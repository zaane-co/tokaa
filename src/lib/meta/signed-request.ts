import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { metaEnv } from "@/lib/env";

/** Parses Meta's signed_request (HMAC-SHA256 with the app secret). */
export function parseSignedRequest(signed: string): { user_id?: string } | null {
  const [sig, payload] = signed.split(".");
  if (!sig || !payload) return null;
  const { META_APP_SECRET, META_APP_SECRET_ALT } = metaEnv();
  const got = Buffer.from(sig, "base64url");
  const ok = [META_APP_SECRET, META_APP_SECRET_ALT].some((secret) => {
    if (!secret) return false;
    const want = createHmac("sha256", secret).update(payload).digest();
    return want.length === got.length && timingSafeEqual(want, got);
  });
  if (!ok) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return { user_id: data.user_id !== undefined ? String(data.user_id) : undefined };
  } catch {
    return null;
  }
}
