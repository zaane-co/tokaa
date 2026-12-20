import "server-only";
import { metaEnv } from "@/lib/env";
import { graph, MetaApiError } from "@/lib/meta/client";
import { WEBHOOK_FIELDS } from "@/lib/meta/config";

/**
 * Instagram API with Unified login (Facebook Login for Business with a
 * configuration that issues a system-user access token). New Meta apps can no
 * longer use "API setup with Instagram login". The login URL shape matches the
 * one Meta's dashboard generates for the configuration (checked 2026-12-20).
 */
export function authorizeUrl(state: string): string {
  const env = metaEnv();
  const url = new URL("https://www.facebook.com/dialog/oauth");
  url.searchParams.set("client_id", env.META_APP_ID);
  url.searchParams.set("config_id", env.META_CONFIG_ID);
  url.searchParams.set("redirect_uri", env.META_REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("override_default_response_type", "true");
  url.searchParams.set("state", state);
  return url.toString();
}

/** Code (single use) to a system-user access token. It does not expire by default. */
export async function exchangeCode(code: string): Promise<{ accessToken: string; expiresAt: Date | null }> {
  const env = metaEnv();
  const res = await graph<{ access_token?: string; expires_in?: number }>("/oauth/access_token", {
    retries: 0,
    query: {
      client_id: env.META_APP_ID,
      client_secret: env.META_APP_SECRET,
      redirect_uri: env.META_REDIRECT_URI,
      code: code.replace(/#_$/, ""),
    },
  });
  if (!res.access_token) throw new Error("Meta did not return an access token");
  return {
    accessToken: res.access_token,
    expiresAt: res.expires_in ? new Date(Date.now() + res.expires_in * 1000) : null,
  };
}

export type IgAccount = { id: string; username?: string; name?: string; profile_picture_url?: string };
const IG_FIELDS = "id,username,name,profile_picture_url";

/**
 * The Instagram accounts the person shared during login. Meta's docs do not
 * name one endpoint for this with a system-user token, so try the Page route
 * first, then the business portfolio routes.
 */
export async function listInstagramAccounts(token: string): Promise<{ accounts: IgAccount[]; tried: string[] }> {
  const found = new Map<string, IgAccount>();
  const tried: string[] = [];
  const attempt = async (label: string, fn: () => Promise<IgAccount[]>) => {
    try {
      const list = await fn();
      tried.push(`${label}: ${list.length}`);
      for (const a of list) if (a?.id) found.set(String(a.id), { ...a, id: String(a.id) });
    } catch (err) {
      tried.push(`${label}: ${err instanceof MetaApiError ? err.describe() : "failed"}`);
    }
  };

  // Meta's debug_token lists the asset IDs granted per permission
  // (granular_scopes.target_ids), which is how Facebook Login for Business
  // reports the assets picked during login. Needs no extra permission.
  await attempt("granted", async () => {
    const env = metaEnv();
    const r = await graph<{
      data: { type?: string; scopes?: string[]; user_id?: string; profile_id?: string; granular_scopes?: { scope: string; target_ids?: string[] }[] };
    }>("/debug_token", {
      query: { input_token: token, access_token: `${env.META_APP_ID}|${env.META_APP_SECRET}` },
    });
    // Diagnostic (no secrets): token type and which asset IDs each permission covers.
    const d = r.data;
    tried.push(
      `token ${d.type ?? "?"}, user ${d.user_id ?? "?"}, scopes [${(d.scopes ?? []).join(",")}], targets [${(d.granular_scopes ?? [])
        .map((g) => `${g.scope}=${(g.target_ids ?? []).join("|") || "all"}`)
        .join(", ")}]`,
    );
    const ids = new Set<string>();
    for (const g of r.data.granular_scopes ?? []) {
      if (g.scope.startsWith("instagram")) for (const id of g.target_ids ?? []) ids.add(String(id));
    }
    const list: IgAccount[] = [];
    for (const id of ids) {
      try {
        list.push(await graph<IgAccount>(`/${id}`, { token, query: { fields: IG_FIELDS } }));
      } catch {
        list.push({ id });
      }
    }
    return list;
  });

  // System-user tokens (Unified login): the Pages shared during login are
  // assigned to the system user; each carries its linked Instagram account.
  // Verified against the live API on 2026-12-20.
  if (found.size === 0) await attempt("assigned_pages", async () => {
    const r = await graph<{ data: { instagram_business_account?: IgAccount }[] }>("/me/assigned_pages", {
      token,
      query: { fields: `instagram_business_account{${IG_FIELDS}}` },
    });
    return r.data.map((p) => p.instagram_business_account).filter((a): a is IgAccount => !!a);
  });

  if (found.size === 0) await attempt("pages", async () => {
    const r = await graph<{ data: { instagram_business_account?: IgAccount }[] }>("/me/accounts", {
      token,
      query: { fields: `instagram_business_account{${IG_FIELDS}}` },
    });
    return r.data.map((p) => p.instagram_business_account).filter((a): a is IgAccount => !!a);
  });

  if (found.size === 0) {
    let businessId: string | undefined;
    await attempt("business", async () => {
      const me = await graph<{ client_business_id?: string }>("/me", { token, query: { fields: "client_business_id" } });
      businessId = me.client_business_id;
      return [];
    });
    if (businessId) {
      for (const edge of ["owned_instagram_accounts", "instagram_accounts"]) {
        await attempt(edge, async () => {
          const r = await graph<{ data: IgAccount[] }>(`/${businessId}/${edge}`, { token, query: { fields: IG_FIELDS } });
          return r.data;
        });
        if (found.size) break;
      }
    }
  }
  return { accounts: [...found.values()], tried };
}

/** Cheap token check: fails if the token was revoked. */
export function checkToken(token: string) {
  return graph<{ id: string }>("/me", { token, query: { fields: "id" } });
}

/** Subscribe one Instagram account to the app's webhook fields. */
export function subscribeWebhooks(token: string, igAccountId: string): Promise<{ success: boolean }> {
  return graph<{ success: boolean }>(`/${igAccountId}/subscribed_apps`, {
    method: "POST",
    token,
    query: { subscribed_fields: WEBHOOK_FIELDS.join(",") },
  });
}
