import "server-only";
import { cookies } from "next/headers";
import { db } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/security/crypto";
import type { ConnectedAccount } from "@/lib/supabase/types";

export const ACCOUNT_COOKIE = "acct";

export function accountToken(account: ConnectedAccount): string {
  return decryptSecret(account.access_token);
}

/** All connected accounts, without the token column. */
export async function listAccounts() {
  const { data, error } = await db()
    .from("connected_accounts")
    .select("id, instagram_account_id, username, name, profile_picture_url, status, status_detail, token_expires_at, token_refreshed_at, created_at, account_for")
    .order("created_at");
  if (error) throw new Error(error.message);
  return data;
}

export type AccountSummary = Awaited<ReturnType<typeof listAccounts>>[number];

/** The account picked in the header switcher (falls back to the first one). */
export async function selectedAccount(): Promise<{ accounts: AccountSummary[]; current: AccountSummary | null }> {
  const accounts = await listAccounts();
  const wanted = (await cookies()).get(ACCOUNT_COOKIE)?.value;
  const current = accounts.find((a) => a.id === wanted) ?? accounts[0] ?? null;
  return { accounts, current };
}
