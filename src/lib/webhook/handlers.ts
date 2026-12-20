import "server-only";
import { db } from "@/lib/supabase/admin";
import { accountToken } from "@/lib/accounts";
import { replyToComment } from "@/lib/meta/messaging";
import { MetaApiError } from "@/lib/meta/client";
import { handleInput, handlePayload, startFlow, type FlowCtx } from "@/lib/flows/engine";
import { matchesKeywords, matchesPost } from "@/lib/triggers/match";
import { sendToContact, log as logOutbound } from "@/lib/send";
import { renderTemplate } from "@/lib/templates";
import { errorMessage } from "@/lib/logger";
import type { ConnectedAccount, Contact, Json, Trigger, TriggerType } from "@/lib/supabase/types";
import type { NormalizedEvent } from "@/lib/meta/normalize";

type HandledEvent = Exclude<NormalizedEvent, { kind: "skipped" }>;

/**
 * Records every interaction (contact + inbound log), then decides what runs:
 *   comment       -> comment_keyword trigger (private reply + optional public reply)
 *   postback      -> flow engine (button taps, follow gate)
 *   message       -> quick reply > awaited input > story reply > DM keyword > welcome > fallback
 *   story_mention -> story_mention trigger
 * Contacts under human takeover are only recorded.
 */
export async function handleEvent(account: ConnectedAccount, event: HandledEvent): Promise<void> {
  if (account.status === "disconnected") return;

  if (event.kind === "comment") {
    if (event.isOwn) return; // our own (public) replies must never trigger
    // A comment does not open the 24h window (private replies have their own rule).
    const { contact } = await upsertContact(account.id, event.fromId, { username: event.fromUsername });
    await logInbound(account.id, contact.id, event);
    if (contact.human_takeover) return;

    const trigger = (await activeTriggers(account.id, "comment_keyword")).find(
      (t) => matchesPost(t, [event.mediaId, event.originalMediaId]) && matchesKeywords(t, event.text),
    );
    if (!trigger?.flow_id) return;

    await startFlow({ account, contact, commentId: event.commentId }, trigger.flow_id);
    if (trigger.public_replies.length) {
      const text = trigger.public_replies[Math.floor(Math.random() * trigger.public_replies.length)];
      await publicReply(account, contact, event.commentId, renderTemplate(text, contact));
    }
    return;
  }

  // DMs, button taps, story replies and mentions open the 24h window.
  const at = event.timestamp ? new Date(event.timestamp).toISOString() : new Date().toISOString();
  const { contact, firstDm } = await upsertContact(account.id, event.senderId, { last_interaction_at: at });
  await logInbound(account.id, contact.id, event);
  if (contact.human_takeover) return;
  const ctx: FlowCtx = { account, contact };

  if (event.kind === "postback") {
    await handlePayload(ctx, event.payload);
    return;
  }

  if (event.kind === "story_mention") {
    const t = (await activeTriggers(account.id, "story_mention"))[0];
    if (t?.flow_id) await startFlow(ctx, t.flow_id);
    return;
  }

  // message
  if (event.quickReplyPayload && (await handlePayload(ctx, event.quickReplyPayload))) return;
  const text = event.text ?? "";
  if (text && (await handleInput(ctx, text))) return;

  if (event.storyReply) {
    const t = (await activeTriggers(account.id, "story_reply")).find((x) => matchesKeywords(x, text));
    if (t?.flow_id) return startFlow(ctx, t.flow_id);
  }

  const kw = (await activeTriggers(account.id, "dm_keyword")).find((t) => matchesKeywords(t, text));
  if (kw?.flow_id) return startFlow(ctx, kw.flow_id);

  if (firstDm) {
    const welcome = (await activeTriggers(account.id, "welcome"))[0];
    if (welcome?.flow_id) return startFlow(ctx, welcome.flow_id);
  }

  if (account.fallback_enabled && account.fallback_message?.trim()) {
    await sendToContact(account, contact, { text: renderTemplate(account.fallback_message, contact) });
  }
}

async function activeTriggers(accountId: string, type: TriggerType): Promise<Trigger[]> {
  const { data, error } = await db()
    .from("triggers")
    .select("*")
    .eq("account_id", accountId)
    .eq("type", type)
    .eq("is_active", true)
    .order("created_at");
  if (error) throw new Error(`trigger lookup failed: ${error.message}`);
  return data;
}

async function publicReply(account: ConnectedAccount, contact: Contact, commentId: string, text: string) {
  const payload = { public_reply: { comment_id: commentId, text } } as Json;
  try {
    await replyToComment(accountToken(account), commentId, text);
    await logOutbound(account.id, contact.id, payload, "sent", null);
  } catch (err) {
    await logOutbound(account.id, contact.id, payload, "failed", err instanceof MetaApiError ? err.describe() : errorMessage(err));
  }
}

async function upsertContact(
  accountId: string,
  igsid: string,
  fields: { username?: string | null; last_interaction_at?: string },
): Promise<{ contact: Contact; firstDm: boolean }> {
  // Only columns present in the row are updated on conflict, so a DM (no
  // username in the payload) never blanks a username we already have.
  const row: { account_id: string; instagram_scoped_id: string; username?: string; last_interaction_at?: string } = {
    account_id: accountId,
    instagram_scoped_id: igsid,
  };
  if (fields.username) row.username = fields.username;
  if (fields.last_interaction_at) row.last_interaction_at = fields.last_interaction_at;

  const { data, error } = await db()
    .from("contacts")
    .upsert(row, { onConflict: "account_id,instagram_scoped_id" })
    .select("*")
    .single();
  if (error) throw new Error(`contact upsert failed: ${error.message}`);

  let firstDm = false;
  if (fields.last_interaction_at && !data.first_seen_dm_at) {
    // Claim "first DM" atomically so a duplicate delivery can't send two welcomes.
    const { data: claimed } = await db()
      .from("contacts")
      .update({ first_seen_dm_at: fields.last_interaction_at })
      .eq("id", data.id)
      .is("first_seen_dm_at", null)
      .select("id");
    firstDm = Boolean(claimed?.length);
  }
  return { contact: data, firstDm };
}

async function logInbound(accountId: string, contactId: string, event: HandledEvent): Promise<void> {
  const { error } = await db()
    .from("message_logs")
    .insert({ account_id: accountId, contact_id: contactId, direction: "inbound", payload: event as unknown as Json, status: "received" });
  if (error) throw new Error(`message log insert failed: ${error.message}`);
}
