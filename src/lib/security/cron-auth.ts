import "server-only";
import { securityEnv } from "@/lib/env";
import { safeEqual } from "@/lib/security/signature";

/**
 * Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". Manual calls must
 * send the same header.
 */
export function isAuthorizedCron(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${securityEnv().CRON_SECRET}`;
  return safeEqual(header, expected);
}
