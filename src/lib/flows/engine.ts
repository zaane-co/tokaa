import "server-only";
import { db } from "@/lib/supabase/admin";
import { accountToken } from "@/lib/accounts";
import { getUserProfile, type Button, type OutgoingMessage } from "@/lib/meta/messaging";
import { MetaApiError } from "@/lib/meta/client";
import { sendToContact, log as logOutbound } from "@/lib/send";
import { renderTemplate } from "@/lib/templates";
import { scheduleStep } from "@/lib/queue";
import { stepSchemas, type StepContent } from "@/lib/flows/schema";
import { errorMessage, log } from "@/lib/logger";
import type { ConnectedAccount, Contact, FlowStep, Json, StepType } from "@/lib/supabase/types";

/**
 * Flow engine. A conversation row tracks where each contact is. Steps run in
 * order until one has to wait: for a button tap (buttons, quick replies,
 * follow gate), for typed input (capture_input) or for time (delay).
 *
 * Button payloads carry the step they belong to:
 *   n:<stepId>   continue after that step
 *   fg:<stepId>  follow-gate check for that step
 */

export type FlowCtx = {
  account: ConnectedAccount;
  contact: Contact;
  /** Set when the flow starts from a comment: the first send is a private reply. */
  commentId?: string;
};

type ConversationState = { awaiting?: "tap" | "input" | "delay" | "retry" };

const RATE_LIMIT_RETRY_MS = 60_000;

export async function startFlow(ctx: FlowCtx, flowId: string): Promise<void> {
  // A new flow replaces whatever the contact was in, including pending delays.
  await db()
    .from("scheduled_jobs")
    .update({ status: "cancelled" })
    .eq("contact_id", ctx.contact.id)
    .eq("status", "pending");
  const steps = await loadSteps(flowId);
  if (steps.length === 0) {
    log.warn("flow has no steps", { flowId });
    return;
  }
  await runSteps(ctx, flowId, steps, 0);
}

/** Handles a postback or quick-reply payload. Returns false if it isn't ours. */
export async function handlePayload(ctx: FlowCtx, payload: string): Promise<boolean> {
  const m = /^(n|fg):([0-9a-f-]{36})$/.exec(payload);
  if (!m) return false;
  const [, action, stepId] = m;
  const step = await loadStep(ctx.account.id, stepId);
  if (!step) return false;
  const steps = await loadSteps(step.flow_id);
  const index = steps.findIndex((s) => s.id === step.id);

  if (action === "n") {
    await runSteps(ctx, step.flow_id, steps, index + 1);
    return true;
  }

  // Follow gate: ask Instagram whether this user follows the account.
  const content = parse("follow_gate", step);
  let follows: boolean | null = null;
  try {
    const profile = await getUserProfile(accountToken(ctx.account), ctx.contact.instagram_scoped_id);
    follows = profile.is_user_follow_business ?? null;
    await db()
      .from("contacts")
      .update({
        is_following: follows,
        ...(profile.name && !ctx.contact.name ? { name: profile.name } : {}),
        ...(profile.username && !ctx.contact.username ? { username: profile.username } : {}),
      })
      .eq("id", ctx.contact.id);
  } catch (err) {
    const msg = err instanceof MetaApiError ? err.describe() : errorMessage(err);
    await logOutbound(ctx.account.id, ctx.contact.id, { follow_check: step.id } as Json, "failed", `follow check: ${msg}`);
  }

  if (follows) {
    await runSteps(ctx, step.flow_id, steps, index + 1);
  } else {
    await sendToContact(ctx.account, ctx.contact, buttonTemplate(
      renderTemplate(content.not_following_text, ctx.contact),
      [{ type: "postback", title: content.button_title, payload: `fg:${step.id}` }],
    ));
    await setConversation(ctx, step.flow_id, step.id, { awaiting: "tap" });
  }
  return true;
}

/** Typed reply while a capture_input step is waiting. Returns false if none is. */
export async function handleInput(ctx: FlowCtx, text: string): Promise<boolean> {
  const { data: conv } = await db()
    .from("conversations")
    .select("current_flow_id, current_step_id, state")
    .eq("account_id", ctx.account.id)
    .eq("contact_id", ctx.contact.id)
    .maybeSingle();
  if (!conv?.current_step_id || !conv.current_flow_id) return false;
  if ((conv.state as ConversationState | null)?.awaiting !== "input") return false;

  const step = await loadStep(ctx.account.id, conv.current_step_id);
  if (!step || step.type !== "capture_input") return false;
  const content = parse("capture_input", step);
  const value = text.trim();

  if (!isValid(content.field, value)) {
    await sendToContact(ctx.account, ctx.contact, { text: renderTemplate(content.invalid_text, ctx.contact) });
    return true;
  }

  const update: Partial<Contact> = {};
  if (content.field === "email") update.email = value.toLowerCase();
  else if (content.field === "phone") update.phone = value;
  else if (content.field === "name") update.name = value;
  else update.custom_fields = { ...((ctx.contact.custom_fields as Record<string, Json>) ?? {}), [content.field]: value };
  await db().from("contacts").update(update).eq("id", ctx.contact.id);
  Object.assign(ctx.contact, update);

  if (content.then_text) await sendToContact(ctx.account, ctx.contact, { text: renderTemplate(content.then_text, ctx.contact) });
  const steps = await loadSteps(step.flow_id);
  await runSteps(ctx, step.flow_id, steps, steps.findIndex((s) => s.id === step.id) + 1);
  return true;
}

/** Runs a scheduled job (delay or rate-limit retry). */
export async function runJob(jobId: string): Promise<"done" | "skipped" | "failed"> {
  const now = new Date(Date.now() + 5_000).toISOString();
  const { data: job } = await db()
    .from("scheduled_jobs")
    .update({ status: "running" })
    .eq("id", jobId)
    .eq("status", "pending")
    .lte("run_at", now)
    .select("*")
    .maybeSingle();
  if (!job) return "skipped"; // already taken, cancelled or not due

  try {
    const [{ data: account }, { data: contact }, { data: conv }] = await Promise.all([
      db().from("connected_accounts").select("*").eq("id", job.account_id).single(),
      db().from("contacts").select("*").eq("id", job.contact_id).single(),
      db().from("conversations").select("current_flow_id").eq("account_id", job.account_id).eq("contact_id", job.contact_id).maybeSingle(),
    ]);
    if (!account || !contact || account.status === "disconnected" || contact.human_takeover || conv?.current_flow_id !== job.flow_id) {
      await db().from("scheduled_jobs").update({ status: "cancelled" }).eq("id", job.id);
      return "skipped";
    }
    const steps = await loadSteps(job.flow_id);
    const index = steps.findIndex((s) => s.id === job.step_id);
    if (index >= 0) await runSteps({ account, contact }, job.flow_id, steps, index);
    await db().from("scheduled_jobs").update({ status: "done", attempts: job.attempts + 1 }).eq("id", job.id);
    return "done";
  } catch (err) {
    await db()
      .from("scheduled_jobs")
      .update({ status: "failed", attempts: job.attempts + 1, error: errorMessage(err) })
      .eq("id", job.id);
    return "failed";
  }
}

// ---------------------------------------------------------------------------

async function runSteps(ctx: FlowCtx, flowId: string, steps: FlowStep[], from: number): Promise<void> {
  for (let i = from; i < steps.length; i++) {
    const step = steps[i];
    let waitFor: ConversationState["awaiting"] | null = null;
    let message: OutgoingMessage | null = null;

    switch (step.type) {
      case "message": {
        const c = parse("message", step);
        const text = renderTemplate(c.text, ctx.contact);
        if (c.quick_replies.length) {
          message = {
            text,
            quick_replies: c.quick_replies.map((title) => ({ content_type: "text", title, payload: `n:${step.id}` })),
          };
          waitFor = "tap";
        } else {
          message = { text };
        }
        break;
      }
      case "buttons": {
        const c = parse("buttons", step);
        const buttons: Button[] = c.buttons.map((b) =>
          b.kind === "url" ? { type: "web_url", title: b.title, url: b.url } : { type: "postback", title: b.title, payload: `n:${step.id}` },
        );
        const text = renderTemplate(c.text, ctx.contact);
        message = c.image_url
          ? {
              attachment: {
                type: "template",
                payload: {
                  template_type: "generic",
                  elements: [{ title: text.slice(0, 80), subtitle: c.subtitle || undefined, image_url: c.image_url, buttons }],
                },
              },
            }
          : buttonTemplate(text, buttons);
        if (c.buttons.some((b) => b.kind === "next")) waitFor = "tap";
        break;
      }
      case "follow_gate": {
        const c = parse("follow_gate", step);
        message = buttonTemplate(renderTemplate(c.text, ctx.contact), [
          { type: "postback", title: c.button_title, payload: `fg:${step.id}` },
        ]);
        waitFor = "tap";
        break;
      }
      case "capture_input": {
        const c = parse("capture_input", step);
        message = { text: renderTemplate(c.prompt, ctx.contact) };
        waitFor = "input";
        break;
      }
      case "add_tag": {
        const { tag } = parse("add_tag", step);
        if (!ctx.contact.tags.includes(tag)) {
          ctx.contact.tags = [...ctx.contact.tags, tag];
          await db().from("contacts").update({ tags: ctx.contact.tags }).eq("id", ctx.contact.id);
        }
        continue;
      }
      case "delay": {
        const { minutes } = parse("delay", step);
        const next = steps[i + 1];
        if (next) {
          await scheduleStep({
            accountId: ctx.account.id,
            contactId: ctx.contact.id,
            flowId,
            stepId: next.id,
            runAt: new Date(Date.now() + minutes * 60_000),
          });
          await setConversation(ctx, flowId, step.id, { awaiting: "delay" });
          return;
        }
        continue;
      }
    }

    if (message) {
      const result = await sendToContact(ctx.account, ctx.contact, message, { commentId: ctx.commentId });
      if (result === "sent") {
        ctx.commentId = undefined; // only one private reply per comment
      } else if (result === "rate_limited") {
        await scheduleStep({
          accountId: ctx.account.id,
          contactId: ctx.contact.id,
          flowId,
          stepId: step.id,
          runAt: new Date(Date.now() + RATE_LIMIT_RETRY_MS),
        });
        await setConversation(ctx, flowId, step.id, { awaiting: "retry" });
        return;
      } else {
        // blocked or failed: already logged; stop here so we don't skip ahead.
        await setConversation(ctx, flowId, step.id, {});
        return;
      }
    }
    if (waitFor) {
      await setConversation(ctx, flowId, step.id, { awaiting: waitFor });
      return;
    }
  }
  // Finished.
  await setConversation(ctx, null, null, {});
}

function buttonTemplate(text: string, buttons: Button[]): OutgoingMessage {
  return { attachment: { type: "template", payload: { template_type: "button", text, buttons } } };
}

function parse<T extends StepType>(type: T, step: FlowStep): StepContent[T] {
  return stepSchemas[type].parse(step.content) as StepContent[T];
}

function isValid(field: string, value: string): boolean {
  if (!value || value.length > 500) return false;
  if (field === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  if (field === "phone") return /^\+?[0-9][0-9 ()-]{5,19}$/.test(value);
  return true;
}

async function loadSteps(flowId: string): Promise<FlowStep[]> {
  const { data, error } = await db().from("flow_steps").select("*").eq("flow_id", flowId).order("position");
  if (error) throw new Error(`could not load flow steps: ${error.message}`);
  return data;
}

async function loadStep(accountId: string, stepId: string): Promise<FlowStep | null> {
  const { data } = await db().from("flow_steps").select("*").eq("id", stepId).eq("account_id", accountId).maybeSingle();
  return data;
}

async function setConversation(ctx: FlowCtx, flowId: string | null, stepId: string | null, state: ConversationState) {
  const { error } = await db()
    .from("conversations")
    .upsert(
      {
        account_id: ctx.account.id,
        contact_id: ctx.contact.id,
        current_flow_id: flowId,
        current_step_id: stepId,
        state: state as Json,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "account_id,contact_id" },
    );
  if (error) throw new Error(`conversation update failed: ${error.message}`);
}
