import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { exchangeCode, listInstagramAccounts, subscribeWebhooks } from "@/lib/meta/oauth";
import { encryptSecret } from "@/lib/security/crypto";
import { safeEqual } from "@/lib/security/signature";
import { db } from "@/lib/supabase/admin";
import { ACCOUNT_COOKIE } from "@/lib/accounts";
import { MetaApiError } from "@/lib/meta/client";
import { errorMessage, log } from "@/lib/logger";

/**
 * Meta redirects here with ?code= after Facebook Login for Business. Exchange
 * it for a system-user token, store every shared Instagram account with it
 * (encrypted) and subscribe each one to webhooks.
 */
export async function GET(request: NextRequest) {
  const back = (q: string) => NextResponse.redirect(new URL(`/dashboard/accounts?${q}`, request.url));
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const params = request.nextUrl.searchParams;
  if (params.get("error")) return back(`error=${encodeURIComponent(params.get("error_description") ?? "Connection was cancelled")}`);

  const state = params.get("state") ?? "";
  const expected = request.cookies.get("ig_oauth_state")?.value ?? "";
  const code = params.get("code");
  if (!code || !expected || !safeEqual(state, expected)) return back("error=Login+expired%2C+please+try+again");

  try {
    const token = await exchangeCode(code);
    const { accounts, tried } = await listInstagramAccounts(token.accessToken);
    if (accounts.length === 0) {
      log.warn("no instagram accounts shared", { tried: tried.join("; ") });
      return back(`error=${encodeURIComponent(`No Instagram account was shared. Pick one during login. (${tried.join("; ")})`)}`);
    }

    let firstId: string | null = null;
    let webhookFailed = false;
    for (const ig of accounts) {
      const { data: account, error } = await db()
        .from("connected_accounts")
        .upsert(
          {
            instagram_account_id: ig.id,
            username: ig.username ?? null,
            name: ig.name ?? null,
            profile_picture_url: ig.profile_picture_url ?? null,
            access_token: encryptSecret(token.accessToken),
            token_expires_at: token.expiresAt?.toISOString() ?? null,
            token_refreshed_at: new Date().toISOString(),
            owner_user_id: user.id,
            status: "active",
            status_detail: null,
          },
          { onConflict: "instagram_account_id" },
        )
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      firstId ??= account.id;

      try {
        await subscribeWebhooks(token.accessToken, ig.id);
      } catch (err) {
        const msg = err instanceof MetaApiError ? err.describe() : errorMessage(err);
        await db().from("connected_accounts").update({ status_detail: `Webhook subscription failed: ${msg}` }).eq("id", account.id);
        webhookFailed = true;
      }
    }

    // First stop after connecting: the short setup (who it is for, message access).
    const res = NextResponse.redirect(new URL(`/setup/${firstId}${webhookFailed ? "?warn=webhooks" : ""}`, request.url));
    if (firstId) res.cookies.set(ACCOUNT_COOKIE, firstId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
    res.cookies.delete("ig_oauth_state");
    return res;
  } catch (err) {
    const msg = err instanceof MetaApiError ? err.describe() : errorMessage(err);
    log.error("instagram connect failed", { error: msg });
    return back(`error=${encodeURIComponent(msg)}`);
  }
}
