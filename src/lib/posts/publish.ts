import "server-only";
import { graph, MetaApiError } from "@/lib/meta/client";
import { accountToken } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { errorMessage } from "@/lib/logger";
import type { ConnectedAccount, PostMedia, ScheduledPost } from "@/lib/supabase/types";

/*
 * Instagram Content Publishing (Instagram API with Facebook Login):
 *   1. POST /{ig-user-id}/media           -> container id
 *   2. GET  /{container-id}?fields=status_code until FINISHED
 *   3. POST /{ig-user-id}/media_publish   (creation_id) -> media id
 * Carousels: one child container per item (is_carousel_item=true), then a
 * CAROUSEL parent with children=<ids>. Containers expire after 24h, so they are
 * only created once the post is due. Needs the instagram_content_publish permission.
 */

const CHILDREN = "children:"; // container_id prefix while carousel items process
const MAX_CHECKS = 20; // one check a minute

type Status = "FINISHED" | "IN_PROGRESS" | "ERROR" | "EXPIRED" | "PUBLISHED";

async function createContainer(token: string, igId: string, params: Record<string, string>): Promise<string> {
  const res = await graph<{ id: string }>(`/${igId}/media`, { method: "POST", token, form: params });
  return res.id;
}

async function containerStatus(token: string, id: string): Promise<Status> {
  const res = await graph<{ status_code: Status }>(`/${id}`, { token, query: { fields: "status_code" } });
  return res.status_code;
}

function itemParams(m: PostMedia): Record<string, string> {
  return m.type === "video" ? { media_type: "VIDEO", video_url: m.url, is_carousel_item: "true" } : { image_url: m.url, is_carousel_item: "true" };
}

/** Starts publishing: returns the container id, or "children:<ids>" for a carousel. */
async function start(token: string, igId: string, post: ScheduledPost): Promise<string> {
  const [first] = post.media;
  if (!first) throw new Error("This post has no photo or video.");
  if (post.kind === "story") {
    return createContainer(token, igId, first.type === "video" ? { media_type: "STORIES", video_url: first.url } : { media_type: "STORIES", image_url: first.url });
  }
  // Single videos publish as reels (Instagram's only feed video type now).
  if (post.kind === "reel" || (post.media.length === 1 && first.type === "video")) {
    return createContainer(token, igId, { media_type: "REELS", video_url: first.url, caption: post.caption, share_to_feed: "true" });
  }
  if (post.media.length === 1) return createContainer(token, igId, { image_url: first.url, caption: post.caption });
  const ids: string[] = [];
  for (const m of post.media) ids.push(await createContainer(token, igId, itemParams(m)));
  return CHILDREN + ids.join(",");
}

const update = (id: string, patch: Partial<ScheduledPost>) =>
  db().from("scheduled_posts").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);

const fail = async (id: string, error: string) => {
  await update(id, { status: "failed", error });
  return "failed" as const;
};

/** Plain-language version of the Meta errors people are likely to hit. */
function explain(err: unknown): string {
  if (err instanceof MetaApiError) {
    // 200/5258005 is Meta blocking the whole app, not a missing permission.
    if (err.code === 200 && err.subcode === 5258005) return `Meta has blocked TOKAA's API access. Check the app's dashboard in Meta, then try again. (${err.describe()})`;
    if (err.code === 10 || err.code === 200) return "Instagram has not allowed TOKAA to publish yet. Add the instagram_content_publish permission in Meta, then reconnect the account.";
    if (err.code === 9 || err.subcode === 2207042) return "Instagram's daily publishing limit is reached. Try again tomorrow.";
    return err.describe();
  }
  return errorMessage(err);
}

/**
 * Moves one post forward. Safe to call every minute: each step claims the row
 * first, so two runs never publish the same post twice.
 */
export async function runPost(id: string): Promise<"published" | "waiting" | "failed" | "skipped"> {
  const { data: post } = await db().from("scheduled_posts").select("*").eq("id", id).maybeSingle();
  if (!post || !["scheduled", "publishing"].includes(post.status)) return "skipped";
  if (post.status === "scheduled" && new Date(post.publish_at).getTime() > Date.now() + 5_000) return "skipped";

  const { data: account } = await db().from("connected_accounts").select("*").eq("id", post.account_id).maybeSingle<ConnectedAccount>();
  if (!account || account.status === "disconnected") return fail(id, "The Instagram account is not connected.");
  const token = accountToken(account);
  const igId = account.instagram_account_id;

  try {
    let containerId = post.container_id;
    if (post.status === "scheduled") {
      const { data: claimed } = await db()
        .from("scheduled_posts")
        .update({ status: "publishing", attempts: 0, error: null, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("status", "scheduled")
        .select("id")
        .maybeSingle();
      if (!claimed) return "skipped";
      containerId = await start(token, igId, post);
      await update(id, { container_id: containerId });
    }
    if (!containerId) {
      // Crashed between claiming and creating the container.
      return Date.now() - new Date(post.updated_at).getTime() > 5 * 60_000 ? fail(id, "Publishing did not start. Try again.") : "waiting";
    }

    if (containerId.startsWith(CHILDREN)) {
      const children = containerId.slice(CHILDREN.length).split(",");
      const states = await Promise.all(children.map((c) => containerStatus(token, c)));
      if (states.some((s) => s === "ERROR" || s === "EXPIRED")) return fail(id, "Instagram could not process one of the carousel items. Check the file format.");
      if (!states.every((s) => s === "FINISHED")) return wait(id, post.attempts);
      containerId = await createContainer(token, igId, { media_type: "CAROUSEL", children: children.join(","), caption: post.caption });
      await update(id, { container_id: containerId });
    }

    const status = await containerStatus(token, containerId);
    if (status === "ERROR" || status === "EXPIRED") {
      return fail(id, status === "EXPIRED" ? "The upload expired before publishing. Try again." : "Instagram could not process this file. Photos must be JPEG; videos MP4 or MOV, 3 seconds or longer.");
    }
    if (status !== "FINISHED") return wait(id, post.attempts);

    // Claim the publish itself: whoever flips the row first publishes.
    const { data: mine } = await db()
      .from("scheduled_posts")
      .update({ status: "published", updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "publishing")
      .select("id")
      .maybeSingle();
    if (!mine) return "skipped";
    try {
      const published = await graph<{ id: string }>(`/${igId}/media_publish`, { method: "POST", token, form: { creation_id: containerId } });
      let permalink: string | null = null;
      try {
        permalink = (await graph<{ permalink?: string }>(`/${published.id}`, { token, query: { fields: "permalink" } })).permalink ?? null;
      } catch {
        // The post is up; the link is a nice-to-have.
      }
      await update(id, { ig_media_id: published.id, permalink, error: null });
      return "published";
    } catch (err) {
      return fail(id, explain(err));
    }
  } catch (err) {
    return fail(id, explain(err));
  }
}

async function wait(id: string, attempts: number) {
  if (attempts + 1 >= MAX_CHECKS) return fail(id, "Instagram took too long to process this video. Try a shorter or smaller file.");
  await update(id, { attempts: attempts + 1 });
  return "waiting" as const;
}

/** Everything due now or still processing. */
export async function runDuePosts(): Promise<Record<string, number>> {
  const { data } = await db()
    .from("scheduled_posts")
    .select("id")
    .or(`status.eq.publishing,and(status.eq.scheduled,publish_at.lte.${new Date().toISOString()})`)
    .order("publish_at")
    .limit(10);
  const out: Record<string, number> = {};
  for (const { id } of data ?? []) {
    const r = await runPost(id);
    out[r] = (out[r] ?? 0) + 1;
  }
  return out;
}
