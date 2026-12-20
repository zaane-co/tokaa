import { isAuthorizedCron } from "@/lib/security/cron-auth";
import { runDuePosts } from "@/lib/posts/publish";

export const maxDuration = 60;

/** Publishes scheduled posts that are due. Called every minute by Supabase pg_cron. */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return new Response("Unauthorized", { status: 401 });
  return Response.json(await runDuePosts());
}
