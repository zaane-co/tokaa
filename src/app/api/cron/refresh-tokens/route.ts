import { isAuthorizedCron } from "@/lib/security/cron-auth";
import { refreshTokens } from "@/lib/tokens";

export const maxDuration = 60;

/** Daily: refresh long-lived tokens before they expire. */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return new Response("Unauthorized", { status: 401 });
  const results = await refreshTokens();
  return Response.json({ refreshed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length });
}
