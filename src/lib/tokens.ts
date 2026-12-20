import "server-only";
import { db } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/security/crypto";
import { checkToken } from "@/lib/meta/oauth";
import { MetaApiError } from "@/lib/meta/client";
import { errorMessage } from "@/lib/logger";

/**
 * Unified login issues system-user tokens that do not expire, so there is
 * nothing to refresh. This checks each token still works (the business can
 * revoke access) and flags the account as token_error if not. A revoked token
 * needs a reconnect.
 */
export async function refreshTokens(opts: { accountId?: string; force?: boolean } = {}) {
  let q = db().from("connected_accounts").select("id, access_token, status").neq("status", "disconnected");
  if (opts.accountId) q = q.eq("id", opts.accountId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);

  const results: { id: string; ok: boolean; error?: string }[] = [];
  for (const a of data) {
    try {
      await checkToken(decryptSecret(a.access_token));
      await db().from("connected_accounts").update({ status: "active", status_detail: null, token_refreshed_at: new Date().toISOString() }).eq("id", a.id);
      results.push({ id: a.id, ok: true });
    } catch (err) {
      const msg = err instanceof MetaApiError ? err.describe() : errorMessage(err);
      await db().from("connected_accounts").update({ status: "token_error", status_detail: `Token check failed, reconnect this account: ${msg}` }).eq("id", a.id);
      results.push({ id: a.id, ok: false, error: msg });
    }
  }
  return results;
}
