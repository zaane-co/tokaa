import { verifyQstash } from "@/lib/queue";
import { appEnv } from "@/lib/env";
import { runJob } from "@/lib/flows/engine";

export const maxDuration = 60;

/** Called by QStash when a delayed step is due. Signature-checked. */
export async function POST(request: Request) {
  const body = await request.text();
  const url = `${appEnv().NEXT_PUBLIC_APP_URL}/api/queue/run`;
  if (!(await verifyQstash(request.headers.get("upstash-signature"), body, url))) {
    return new Response("Invalid signature", { status: 401 });
  }
  let jobId: unknown;
  try {
    jobId = JSON.parse(body).jobId;
  } catch {
    return new Response("Bad body", { status: 400 });
  }
  if (typeof jobId !== "string") return new Response("Bad body", { status: 400 });
  const result = await runJob(jobId);
  return Response.json({ result });
}
