import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { exchangeCode, getMe, subscribeWebhooks, toLongLived } from "@/lib/meta/oauth";
import { encryptSecret } from "@/lib/security/crypto";
import { safeEqual } from "@/lib/security/signature";
import { db } from "@/lib/supabase/admin";
import { ACCOUNT_COOKIE } from "@/lib/accounts";
import { MetaApiError } from "@/lib/meta/client";
import { errorMessage, log } from "@/lib/logger";

/**
 * Instagram redirects here with ?code=. Exchange it for a long-lived token,
 * read the account, store it encrypted, subscribe it to webhooks.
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
    const short = await exchangeCode(code);
    const long = await toLongLived(short.accessToken);
    const me = await getMe(long.accessToken);
    const igId = String(me.user_id ?? short.userId);

    const { data: account, error } = await db()
      .from("connected_accounts")
      .upsert(
        {
          instagram_account_id: igId,
          username: me.username ?? null,
          name: me.name ?? null,
          profile_picture_url: me.profile_picture_url ?? null,
          access_token: encryptSecret(long.accessToken),
          token_expires_at: long.expiresAt.toISOString(),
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

    let note = "connected=1";
    try {
      await subscribeWebhooks(long.accessToken);
    } catch (err) {
      const msg = err instanceof MetaApiError ? err.describe() : errorMessage(err);
      await db().from("connected_accounts").update({ status_detail: `Webhook subscription failed: ${msg}` }).eq("id", account.id);
      note = "connected=1&warn=webhooks";
    }

    const res = back(note);
    res.cookies.set(ACCOUNT_COOKIE, account.id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
    res.cookies.delete("ig_oauth_state");
    return res;
  } catch (err) {
    const msg = err instanceof MetaApiError ? err.describe() : errorMessage(err);
    log.error("instagram connect failed", { error: msg });
    return back(`error=${encodeURIComponent(msg)}`);
  }
}
