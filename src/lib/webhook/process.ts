import "server-only";
import { db } from "@/lib/supabase/admin";
import type { ConnectedAccount } from "@/lib/supabase/types";
import { webhookPayloadSchema } from "@/lib/meta/webhook-schema";
import { normalizeEntry } from "@/lib/meta/normalize";
import { handleEvent } from "@/lib/webhook/handlers";
import { errorMessage, log } from "@/lib/logger";

export const MAX_ATTEMPTS = 5;

/**
 * Process one stored webhook_events row. Safe to call more than once for the
 * same row (from after() and from the sweep): each comment / message is
 * claimed in processed_event_keys before it is handled, so it runs once.
 */
export async function processWebhookEvent(eventId: string): Promise<void> {
  const supabase = db();
  const { data: row, error: loadError } = await supabase
    .from("webhook_events")
    .select("id, raw, processed_at, attempts")
    .eq("id", eventId)
    .single();
  if (loadError || !row) {
    log.error("webhook event not found", { eventId, error: loadError?.message });
    return;
  }
  if (row.processed_at) return;

  await supabase.from("webhook_events").update({ attempts: row.attempts + 1 }).eq("id", eventId);

  const parsed = webhookPayloadSchema.safeParse(row.raw);
  if (!parsed.success) return finish(eventId, { error: "payload did not match the expected shape", final: true });
  if (parsed.data.object !== "instagram") {
    return finish(eventId, { error: `ignored object type "${parsed.data.object}"`, final: true });
  }

  // Route each entry to its connected account by entry.id (the account's
  // Instagram professional account ID).
  const entryIds = [...new Set(parsed.data.entry.map((e) => e.id))];
  const { data: accounts, error: accountsError } = await supabase
    .from("connected_accounts")
    .select("*")
    .in("instagram_account_id", entryIds);
  if (accountsError) return finish(eventId, { error: `account lookup failed: ${accountsError.message}`, final: false });

  const byIgId = new Map<string, ConnectedAccount>(accounts.map((a) => [a.instagram_account_id, a]));
  const permanentErrors: string[] = [];
  const retryableErrors: string[] = [];
  let handled = 0;
  let duplicates = 0;

  for (const entry of parsed.data.entry) {
    const account = byIgId.get(entry.id);
    if (!account) {
      permanentErrors.push(`no connected account for entry id ${entry.id}`);
      continue;
    }

    for (const event of normalizeEntry(entry)) {
      if (event.kind === "skipped") continue;

      // Claim the event key. A unique violation means another delivery
      // (or a concurrent worker) already took it.
      const { error: claimError } = await supabase
        .from("processed_event_keys")
        .insert({ account_id: account.id, event_key: event.key });
      if (claimError) {
        if (claimError.code === "23505") {
          duplicates++;
          continue;
        }
        retryableErrors.push(`${event.key}: claim failed: ${claimError.message}`);
        continue;
      }

      try {
        await handleEvent(account, event);
        handled++;
      } catch (err) {
        // Release the claim so a retry can handle it.
        await supabase
          .from("processed_event_keys")
          .delete()
          .eq("account_id", account.id)
          .eq("event_key", event.key);
        retryableErrors.push(`${event.key}: ${errorMessage(err)}`);
      }
    }
  }

  const accountIds = [...new Set(parsed.data.entry.map((e) => byIgId.get(e.id)?.id).filter(Boolean))];
  const accountId = accountIds.length === 1 ? (accountIds[0] as string) : null;
  const errors = [...permanentErrors, ...retryableErrors];

  log.info("webhook event processed", { eventId, handled, duplicates, errors: errors.length });
  return finish(eventId, {
    accountId,
    error: errors.length ? errors.join("; ") : null,
    // Leave retryable failures pending so the sweep tries again.
    final: retryableErrors.length === 0 || row.attempts + 1 >= MAX_ATTEMPTS,
  });
}

async function finish(
  eventId: string,
  result: { error: string | null; final: boolean; accountId?: string | null },
): Promise<void> {
  const update: { error: string | null; processed_at?: string; account_id?: string } = { error: result.error };
  if (result.final) update.processed_at = new Date().toISOString();
  if (result.accountId) update.account_id = result.accountId;
  const { error } = await db().from("webhook_events").update(update).eq("id", eventId);
  if (error) log.error("could not update webhook event", { eventId, error: error.message });
}
