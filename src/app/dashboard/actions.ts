"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require";
import { db } from "@/lib/supabase/admin";
import { ACCOUNT_COOKIE, accountToken, selectedAccount } from "@/lib/accounts";
import { subscribeWebhooks } from "@/lib/meta/oauth";
import { refreshTokens } from "@/lib/tokens";
import { stepSchemas } from "@/lib/flows/schema";
import { MetaApiError } from "@/lib/meta/client";
import { errorMessage } from "@/lib/logger";
import type { Json, StepType } from "@/lib/supabase/types";

/** Every action: signed-in user + the currently selected account. */
async function ctx() {
  await requireUser();
  const { current } = await selectedAccount();
  if (!current) throw new Error("Connect an Instagram account first.");
  return current;
}

export async function switchAccount(formData: FormData) {
  await requireUser();
  const id = String(formData.get("account") ?? "");
  (await cookies()).set(ACCOUNT_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/dashboard", "layout");
}

// Accounts --------------------------------------------------------------------

export async function refreshAccountToken(accountId: string) {
  await requireUser();
  await refreshTokens({ accountId, force: true });
  revalidatePath("/dashboard/accounts");
}

export async function resubscribeAccount(accountId: string) {
  await requireUser();
  const { data: account } = await db().from("connected_accounts").select("*").eq("id", accountId).single();
  if (!account) return;
  try {
    await subscribeWebhooks(accountToken(account), account.instagram_account_id);
    await db().from("connected_accounts").update({ status_detail: null }).eq("id", accountId);
  } catch (err) {
    const msg = err instanceof MetaApiError ? err.describe() : errorMessage(err);
    await db().from("connected_accounts").update({ status_detail: `Webhook subscription failed: ${msg}` }).eq("id", accountId);
  }
  revalidatePath("/dashboard/accounts");
}

export async function disconnectAccount(accountId: string) {
  await requireUser();
  await db().from("connected_accounts").update({ status: "disconnected", status_detail: "Disconnected from the dashboard." }).eq("id", accountId);
  revalidatePath("/dashboard", "layout");
}

export async function reactivateAccount(accountId: string) {
  await requireUser();
  await db().from("connected_accounts").update({ status: "active", status_detail: null }).eq("id", accountId);
  revalidatePath("/dashboard", "layout");
}

// Triggers --------------------------------------------------------------------

const triggerSchema = z.object({
  name: z.string().trim().max(80).optional(),
  type: z.enum(["comment_keyword", "dm_keyword", "story_reply", "story_mention", "welcome"]),
  keywords: z.string().default(""),
  match_type: z.enum(["contains", "exact"]),
  post_id: z.string().trim().max(100).optional(),
  flow_id: z.uuid({ message: "Pick a flow" }),
  public_replies: z.string().default(""),
  is_active: z.boolean(),
});

export type FormState = { error: string | null };

export async function saveTrigger(triggerId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const account = await ctx();
  const parsed = triggerSchema.safeParse({
    ...Object.fromEntries(formData),
    is_active: formData.get("is_active") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const t = parsed.data;
  const keywords = t.keywords.split(",").map((k) => k.trim()).filter(Boolean);
  // Comments may match any word; a DM trigger needs a keyword (welcome covers "any first DM").
  if (t.type === "dm_keyword" && keywords.length === 0) {
    return { error: "Add at least one keyword." };
  }
  const row = {
    account_id: account.id,
    name: t.name || null,
    type: t.type,
    keywords,
    match_type: t.match_type,
    post_id: t.type === "comment_keyword" && t.post_id ? t.post_id : null,
    flow_id: t.flow_id,
    public_replies: t.type === "comment_keyword" ? t.public_replies.split("\n").map((s) => s.trim()).filter(Boolean) : [],
    is_active: t.is_active,
  };
  const q = triggerId
    ? db().from("triggers").update(row).eq("id", triggerId).eq("account_id", account.id)
    : db().from("triggers").insert(row);
  const { error } = await q;
  if (error) return { error: error.message };
  revalidatePath("/dashboard/flows");
  redirect(`/dashboard/flows/${t.flow_id}`);
}

export async function setTriggerActive(triggerId: string, active: boolean) {
  const account = await ctx();
  await db().from("triggers").update({ is_active: active }).eq("id", triggerId).eq("account_id", account.id);
  revalidatePath("/dashboard/triggers");
}

export async function deleteTrigger(triggerId: string) {
  const account = await ctx();
  await db().from("triggers").delete().eq("id", triggerId).eq("account_id", account.id);
  revalidatePath("/dashboard/flows");
  redirect("/dashboard/flows");
}

// Flows -----------------------------------------------------------------------

export async function createFlow(formData: FormData) {
  const account = await ctx();
  const name = String(formData.get("name") ?? "").trim() || "Untitled flow";
  const { data, error } = await db().from("flows").insert({ account_id: account.id, name }).select("id").single();
  if (error) throw new Error(error.message);
  redirect(`/dashboard/flows/${data.id}`);
}

export async function deleteFlow(flowId: string) {
  const account = await ctx();
  await db().from("flows").delete().eq("id", flowId).eq("account_id", account.id);
  revalidatePath("/dashboard/flows");
  redirect("/dashboard/flows");
}

export type EditorStep = { id?: string; type: StepType; content: Record<string, unknown>; pos?: { x: number; y: number } | null };

export async function saveFlow(flowId: string, name: string, steps: EditorStep[]): Promise<{ error: string | null }> {
  const account = await ctx();
  const { data: flow } = await db().from("flows").select("id").eq("id", flowId).eq("account_id", account.id).maybeSingle();
  if (!flow) return { error: "Flow not found." };

  const rows: { id: string; account_id: string; flow_id: string; position: number; type: StepType; content: Json; canvas_position: Json | null }[] = [];
  for (const [i, s] of steps.entries()) {
    const schema = stepSchemas[s.type];
    if (!schema) return { error: `Step ${i + 1}: unknown type.` };
    const content = { ...s.content };
    if (s.type === "message" && Array.isArray(content.quick_replies)) {
      content.quick_replies = (content.quick_replies as string[]).map((q) => q.trim()).filter(Boolean);
    }
    const parsed = schema.safeParse(content);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const label = { message: "Message", buttons: "Buttons", follow_gate: "Follow gate", delay: "Delay", add_tag: "Add tag", capture_input: "Ask a question" }[s.type];
      if (issue?.code === "too_small" && issue.path.length === 1) {
        return { error: `Step ${i + 1} (${label}) is empty. Fill it in or delete it, then save.` };
      }
      return { error: `Step ${i + 1} (${label}): ${issue?.path.join(".") || "content"} ${issue?.message ?? "is invalid"}` };
    }
    rows.push({ id: s.id && /^[0-9a-f-]{36}$/.test(s.id) ? s.id : randomUUID(), account_id: account.id, flow_id: flowId, position: i, type: s.type, content: parsed.data as Json, canvas_position: s.pos ? { x: Math.round(s.pos.x), y: Math.round(s.pos.y) } : null });
  }

  // Client-generated ids for new steps must not belong to anything else.
  const { data: existing } = await db().from("flow_steps").select("id").eq("flow_id", flowId);
  const own = new Set((existing ?? []).map((r) => r.id));
  const foreign = rows.filter((r) => !own.has(r.id)).map((r) => r.id);
  if (foreign.length) {
    const { data: clash } = await db().from("flow_steps").select("id").in("id", foreign);
    if (clash?.length) return { error: "Step id conflict, reload the page." };
  }

  await db().from("flows").update({ name: name.trim() || "Untitled flow" }).eq("id", flowId);
  const keep = rows.map((r) => r.id);
  let del = db().from("flow_steps").delete().eq("flow_id", flowId);
  if (keep.length) del = del.not("id", "in", `(${keep.join(",")})`);
  const { error: delError } = await del;
  if (delError) return { error: delError.message };
  if (rows.length) {
    // Positions are unique per flow, checked at commit (deferrable), so
    // reordering in one upsert is safe.
    const { error } = await db().from("flow_steps").upsert(rows, { onConflict: "id" });
    if (error) return { error: error.message };
  }
  revalidatePath(`/dashboard/flows/${flowId}`);
  return { error: null };
}

// Contacts --------------------------------------------------------------------

export async function setHumanTakeover(contactId: string, on: boolean) {
  const account = await ctx();
  await db().from("contacts").update({ human_takeover: on }).eq("id", contactId).eq("account_id", account.id);
  if (on) {
    await db().from("scheduled_jobs").update({ status: "cancelled" }).eq("contact_id", contactId).eq("status", "pending");
    await db().from("conversations").update({ current_flow_id: null, current_step_id: null, state: {} }).eq("contact_id", contactId);
  }
  revalidatePath("/dashboard/contacts");
}

// Settings --------------------------------------------------------------------

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const account = await ctx();
  const parsed = z
    .object({
      fallback_enabled: z.boolean(),
      fallback_message: z.string().trim().max(1000),
      sends_per_minute: z.coerce.number().int().min(1).max(600),
    })
    .safeParse({
      fallback_enabled: formData.get("fallback_enabled") === "on",
      fallback_message: formData.get("fallback_message") ?? "",
      sends_per_minute: formData.get("sends_per_minute"),
    });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  if (parsed.data.fallback_enabled && !parsed.data.fallback_message) return { error: "Write a fallback message or turn it off." };
  const { error } = await db().from("connected_accounts").update(parsed.data).eq("id", account.id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/settings");
  return { error: null };
}

// Compact (quick automation) editor ------------------------------------------

export type CompactInput = {
  name: string;
  triggerId: string | null;
  postId: string | null; // null = any post or reel
  keywords: string[]; // empty = any word
  replyOn: boolean;
  replies: string[];
  opening: { on: boolean; text: string; button: string; stepId?: string };
  link: { text: string; buttons: { title: string; url: string }[]; stepId?: string };
  live: boolean;
};

/**
 * Saves the comment automation shown in the compact editor: an optional
 * opening DM whose button leads to the DM with the link, plus its trigger.
 */
export async function saveCompact(flowId: string, input: CompactInput): Promise<{ error: string | null; triggerId?: string }> {
  const account = await ctx();
  const steps: EditorStep[] = [];
  if (input.opening.on) {
    steps.push({ id: input.opening.stepId, type: "buttons", content: { text: input.opening.text, buttons: [{ kind: "next", title: input.opening.button }] } });
  }
  const links = input.link.buttons.filter((b) => b.title.trim() || b.url.trim());
  steps.push(
    links.length
      ? { id: input.link.stepId, type: "buttons", content: { text: input.link.text, buttons: links.map((b) => ({ kind: "url", title: b.title, url: b.url.trim() })) } }
      : { id: input.link.stepId, type: "message", content: { text: input.link.text, quick_replies: [] } },
  );
  const saved = await saveFlow(flowId, input.name, steps);
  if (saved.error) return { error: saved.error.replace(/^Step 1 \([\w ]+\)/, input.opening.on ? "The opening DM" : "The DM with a link").replace(/^Step 2 \([\w ]+\)/, "The DM with a link") };

  const keywords = input.keywords.map((k) => k.trim()).filter(Boolean);
  const row = {
    account_id: account.id,
    type: "comment_keyword" as const,
    keywords,
    match_type: "contains" as const,
    post_id: input.postId,
    flow_id: flowId,
    public_replies: input.replyOn ? input.replies.map((r) => r.trim()).filter(Boolean) : [],
    is_active: input.live,
  };
  if (input.triggerId) {
    const { error } = await db().from("triggers").update(row).eq("id", input.triggerId).eq("account_id", account.id);
    if (error) return { error: error.message };
    revalidatePath("/dashboard/triggers");
    return { error: null, triggerId: input.triggerId };
  }
  const { data, error } = await db().from("triggers").insert(row).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/dashboard/triggers");
  return { error: null, triggerId: data.id };
}

/** Points an existing trigger at this automation (a trigger starts one automation). */
export async function attachTrigger(triggerId: string, flowId: string): Promise<{ error: string | null }> {
  const account = await ctx();
  const { data: flow } = await db().from("flows").select("id").eq("id", flowId).eq("account_id", account.id).maybeSingle();
  if (!flow) return { error: "Automation not found." };
  const { error } = await db().from("triggers").update({ flow_id: flowId }).eq("id", triggerId).eq("account_id", account.id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/flows");
  return { error: null };
}
