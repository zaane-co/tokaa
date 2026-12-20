import "server-only";
import { db } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import { refreshLongLived } from "@/lib/meta/oauth";
import { MetaApiError } from "@/lib/meta/client";
import { errorMessage } from "@/lib/logger";

const DAY = 24 * 60 * 60 * 1000;

/**
 * Refresh long-lived tokens that are at least a day old and expire within
 * 30 days (or always, with force). Failures flag the account as token_error.
 */
export async function refreshTokens(opts: { accountId?: string; force?: boolean } = {}) {
  let q = db().from("connected_accounts").select("id, access_token, token_expires_at, token_refreshed_at, created_at").neq("status", "disconnected");
  if (opts.accountId) q = q.eq("id", opts.accountId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);

  const results: { id: string; ok: boolean; error?: string }[] = [];
  for (const a of data) {
    const issuedAt = new Date(a.token_refreshed_at ?? a.created_at).getTime();
    const expires = a.token_expires_at ? new Date(a.token_expires_at).getTime() : 0;
    if (Date.now() - issuedAt < DAY) continue; // Meta requires 24h age
    if (!opts.force && expires && expires - Date.now() > 30 * DAY) continue;
    try {
      const t = await refreshLongLived(decryptSecret(a.access_token));
      await db()
        .from("connected_accounts")
        .update({
          access_token: encryptSecret(t.accessToken),
          token_expires_at: t.expiresAt.toISOString(),
          token_refreshed_at: new Date().toISOString(),
          status: "active",
          status_detail: null,
        })
        .eq("id", a.id);
      results.push({ id: a.id, ok: true });
    } catch (err) {
      const msg = err instanceof MetaApiError ? err.describe() : errorMessage(err);
      await db().from("connected_accounts").update({ status: "token_error", status_detail: `Token refresh failed: ${msg}` }).eq("id", a.id);
      results.push({ id: a.id, ok: false, error: msg });
    }
  }
  return results;
}
