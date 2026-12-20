import { isAuthorizedCron } from "@/lib/security/cron-auth";
import { db } from "@/lib/supabase/admin";
import { MAX_ATTEMPTS, processWebhookEvent } from "@/lib/webhook/process";
import { errorMessage } from "@/lib/logger";

export const maxDuration = 60;

/**
 * Safety net for after(), which is best-effort and never retried: re-process
 * webhook events that are still pending a couple of minutes after arrival.
 * Protected by CRON_SECRET (Vercel Cron sends it as a Bearer token).
 */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return new Response("Unauthorized", { status: 401 });

  const olderThan = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data, error } = await db()
    .from("webhook_events")
    .select("id")
    .is("processed_at", null)
    .lt("attempts", MAX_ATTEMPTS)
    .lt("received_at", olderThan)
    .order("received_at", { ascending: true })
    .limit(50);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let failed = 0;
  for (const { id } of data) {
    try {
      await processWebhookEvent(id);
    } catch (err) {
      failed++;
      console.error(JSON.stringify({ level: "error", message: "sweep failed", id, error: errorMessage(err) }));
    }
  }
  return Response.json({ picked: data.length, failed });
}
