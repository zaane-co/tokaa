import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { metaEnv } from "@/lib/env";

/**
 * Verify Meta's X-Hub-Signature-256 header ("sha256=<hex>") against the RAW
 * request bytes. Never verify re-serialised JSON: the bytes would differ.
 */
export function isValidSignature(rawBody: Buffer, header: string | null): boolean {
  if (!header || !header.startsWith("sha256=")) return false;
  const received = Buffer.from(header.slice("sha256=".length), "hex");
  if (received.length !== 32) return false;

  const { META_APP_SECRET, META_APP_SECRET_ALT } = metaEnv();
  const secrets = [META_APP_SECRET, META_APP_SECRET_ALT].filter((s): s is string => Boolean(s));

  // Check every secret (no early exit) so timing does not reveal which matched.
  let ok = false;
  for (const secret of secrets) {
    const expected = createHmac("sha256", secret).update(rawBody).digest();
    if (timingSafeEqual(expected, received)) ok = true;
  }
  return ok;
}

/** Constant-time string compare for verify tokens and bearer secrets. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHmac("sha256", "compare").update(a).digest();
  const hb = createHmac("sha256", "compare").update(b).digest();
  return timingSafeEqual(ha, hb);
}
