import { isAuthorizedCron } from "@/lib/security/cron-auth";
import { db } from "@/lib/supabase/admin";
import { runJob } from "@/lib/flows/engine";

export const maxDuration = 60;

/** Runs due delay jobs (the fallback when QStash is not set up, or missed). */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return new Response("Unauthorized", { status: 401 });
  const { data, error } = await db()
    .from("scheduled_jobs")
    .select("id")
    .eq("status", "pending")
    .lte("run_at", new Date().toISOString())
    .order("run_at")
    .limit(50);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const out = { done: 0, skipped: 0, failed: 0 };
  for (const { id } of data) out[await runJob(id)]++;
  return Response.json(out);
}
