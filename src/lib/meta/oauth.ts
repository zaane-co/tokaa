import "server-only";
import { metaEnv } from "@/lib/env";
import { graph } from "@/lib/meta/client";
import { WEBHOOK_FIELDS } from "@/lib/meta/config";

/**
 * Instagram Login (Business Login for Instagram). Endpoints checked against
 * Meta's docs on 2026-12-19.
 */
export const SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_messages",
  "instagram_business_manage_comments",
] as const;

export function authorizeUrl(state: string): string {
  const env = metaEnv();
  const url = new URL("https://www.instagram.com/oauth/authorize");
  url.searchParams.set("client_id", env.META_APP_ID);
  url.searchParams.set("redirect_uri", env.META_REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES.join(","));
  url.searchParams.set("state", state);
  return url.toString();
}

/** Code (valid 1 hour, single use) to short-lived token. */
export async function exchangeCode(code: string): Promise<{ accessToken: string; userId: string }> {
  const env = metaEnv();
  type Row = { access_token: string; user_id: string | number };
  const res = await graph<{ data?: Row[] } & Partial<Row>>("", {
    url: "https://api.instagram.com/oauth/access_token",
    method: "POST",
    retries: 0, // the code is single use
    form: {
      client_id: env.META_APP_ID,
      client_secret: env.META_APP_SECRET,
      grant_type: "authorization_code",
      redirect_uri: env.META_REDIRECT_URI,
      code: code.replace(/#_$/, ""),
    },
  });
  const row = res.data?.[0] ?? (res as Row);
  if (!row?.access_token) throw new Error("Instagram did not return an access token");
  return { accessToken: row.access_token, userId: String(row.user_id) };
}

/** Short-lived to long-lived token (about 60 days). */
export async function toLongLived(shortToken: string): Promise<{ accessToken: string; expiresAt: Date }> {
  const res = await graph<{ access_token: string; expires_in: number }>("", {
    url: "https://graph.instagram.com/access_token",
    query: { grant_type: "ig_exchange_token", client_secret: metaEnv().META_APP_SECRET, access_token: shortToken },
  });
  return { accessToken: res.access_token, expiresAt: new Date(Date.now() + res.expires_in * 1000) };
}

/** Refresh a long-lived token (must be at least 24 hours old and unexpired). */
export async function refreshLongLived(token: string): Promise<{ accessToken: string; expiresAt: Date }> {
  const res = await graph<{ access_token: string; expires_in: number }>("", {
    url: "https://graph.instagram.com/refresh_access_token",
    query: { grant_type: "ig_refresh_token", access_token: token },
  });
  return { accessToken: res.access_token, expiresAt: new Date(Date.now() + res.expires_in * 1000) };
}

export type IgMe = {
  user_id: string | number; // matches webhook entry.id
  username?: string;
  name?: string;
  profile_picture_url?: string;
  account_type?: string;
};

export function getMe(token: string): Promise<IgMe> {
  return graph<IgMe>("/me", { token, query: { fields: "user_id,username,name,profile_picture_url,account_type" } });
}

/** Subscribe this account to the app's webhook fields. */
export function subscribeWebhooks(token: string): Promise<{ success: boolean }> {
  return graph<{ success: boolean }>("/me/subscribed_apps", {
    method: "POST",
    token,
    query: { subscribed_fields: WEBHOOK_FIELDS.join(",") },
  });
}
