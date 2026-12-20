import "server-only";
import { Client, Receiver } from "@upstash/qstash";
import { appEnv, qstashEnv } from "@/lib/env";
import { db } from "@/lib/supabase/admin";
import { log as logger, errorMessage } from "@/lib/logger";

/**
 * Delayed flow steps. Every job is a row in scheduled_jobs. With QStash set
 * up, QStash calls /api/queue/run at run_at; the cron sweep runs anything
 * still due, so jobs also work without QStash (at cron granularity).
 */
export async function scheduleStep(job: {
  accountId: string;
  contactId: string;
  flowId: string;
  stepId: string;
  runAt: Date;
}): Promise<void> {
  const { data, error } = await db()
    .from("scheduled_jobs")
    .insert({
      account_id: job.accountId,
      contact_id: job.contactId,
      flow_id: job.flowId,
      step_id: job.stepId,
      run_at: job.runAt.toISOString(),
    })
    .select("id")
    .single();
  if (error) throw new Error(`could not schedule step: ${error.message}`);

  const { QSTASH_TOKEN } = qstashEnv();
  if (!QSTASH_TOKEN) return;
  try {
    await new Client({ token: QSTASH_TOKEN }).publishJSON({
      url: `${appEnv().NEXT_PUBLIC_APP_URL}/api/queue/run`,
      body: { jobId: data.id },
      notBefore: Math.ceil(job.runAt.getTime() / 1000),
      retries: 3,
    });
  } catch (err) {
    // The cron sweep still picks the job up.
    logger.warn("qstash publish failed", { jobId: data.id, error: errorMessage(err) });
  }
}

export async function verifyQstash(signature: string | null, body: string, url: string): Promise<boolean> {
  const { QSTASH_CURRENT_SIGNING_KEY, QSTASH_NEXT_SIGNING_KEY } = qstashEnv();
  if (!signature || !QSTASH_CURRENT_SIGNING_KEY || !QSTASH_NEXT_SIGNING_KEY) return false;
  try {
    return await new Receiver({
      currentSigningKey: QSTASH_CURRENT_SIGNING_KEY,
      nextSigningKey: QSTASH_NEXT_SIGNING_KEY,
    }).verify({ signature, body, url });
  } catch {
    return false;
  }
}
