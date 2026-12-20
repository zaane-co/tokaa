import "server-only";
import { db } from "@/lib/supabase/admin";
import { accountToken } from "@/lib/accounts";
import { MetaApiError } from "@/lib/meta/client";
import { sendMessage, type OutgoingMessage, type Recipient } from "@/lib/meta/messaging";
import { errorMessage } from "@/lib/logger";
import type { ConnectedAccount, Contact, Json } from "@/lib/supabase/types";

export type SendResult = "sent" | "blocked" | "rate_limited" | "failed";

const DAY = 24 * 60 * 60 * 1000;

/** Is the contact inside the 24-hour messaging window? */
export function inWindow(contact: Pick<Contact, "last_interaction_at">): boolean {
  if (!contact.last_interaction_at) return false;
  return Date.now() - new Date(contact.last_interaction_at).getTime() < DAY;
}

/**
 * The only way the app sends a DM. Checks the 24h window (or uses a private
 * reply to a comment), applies the per-account rate limit, and logs every
 * outcome to message_logs.
 */
export async function sendToContact(
  account: ConnectedAccount,
  contact: Contact,
  message: OutgoingMessage,
  opts: { commentId?: string } = {},
): Promise<SendResult> {
  const recipient: Recipient = opts.commentId ? { comment_id: opts.commentId } : { id: contact.instagram_scoped_id };
  const payload = { recipient, message, private_reply: Boolean(opts.commentId) } as unknown as Json;

  // Private replies have their own rule (7 days from the comment, one per
  // comment); everything else needs the 24h window.
  if (!opts.commentId && !inWindow(contact)) {
    await log(account.id, contact.id, payload, "blocked", "blocked: outside window");
    return "blocked";
  }

  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await db()
    .from("message_logs")
    .select("id", { count: "exact", head: true })
    .eq("account_id", account.id)
    .eq("direction", "outbound")
    .eq("status", "sent")
    .gte("created_at", since);
  if ((count ?? 0) >= account.sends_per_minute) {
    await log(account.id, contact.id, payload, "rate_limited", "rate limit reached, retrying shortly");
    return "rate_limited";
  }

  try {
    const res = await sendMessage(accountToken(account), account.instagram_account_id, recipient, message);
    await log(account.id, contact.id, { ...(payload as object), message_id: res.message_id ?? null } as Json, "sent", null);
    return "sent";
  } catch (err) {
    const msg = err instanceof MetaApiError ? err.describe() : errorMessage(err);
    await log(account.id, contact.id, payload, "failed", msg);
    return "failed";
  }
}

export async function log(accountId: string, contactId: string | null, payload: Json, status: string, error: string | null) {
  await db().from("message_logs").insert({ account_id: accountId, contact_id: contactId, direction: "outbound", payload, status, error });
}
