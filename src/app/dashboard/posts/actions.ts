"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/require";
import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { runPost } from "@/lib/posts/publish";
import type { PostMedia, ScheduledPost } from "@/lib/supabase/types";

const BUCKET = "post-media";

async function ctx() {
  await requireUser();
  const { current } = await selectedAccount();
  if (!current) throw new Error("Connect an Instagram account first.");
  return current;
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "video/mp4": "mp4", "video/quicktime": "mov" };

/** A one-time upload URL, so files go straight from the browser to storage. */
export async function uploadUrl(contentType: string): Promise<{ error: string } | { signedUrl: string; path: string; url: string }> {
  const account = await ctx();
  const ext = EXT[contentType];
  if (!ext) return { error: "Use a JPEG photo, or an MP4 or MOV video." };
  const path = `${account.id}/${randomUUID()}.${ext}`;
  const { data, error } = await db().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error) return { error: error.message };
  const url = db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  return { signedUrl: data.signedUrl, path, url };
}

export type PostInput = {
  id: string | null;
  kind: ScheduledPost["kind"];
  caption: string;
  media: PostMedia[];
  publishAt: string; // ISO
  status: "draft" | "scheduled";
};

function check(p: PostInput): string | null {
  if (p.media.length === 0) return "Add a photo or video.";
  if (p.kind === "story" && p.media.length > 1) return "A story takes one photo or video.";
  if (p.kind === "reel" && (p.media.length > 1 || p.media[0].type !== "video")) return "A reel takes one video.";
  if (p.kind === "post" && p.media.length > 10) return "A post takes up to 10 photos or videos.";
  if (p.caption.length > 2200) return "Captions can be up to 2,200 characters.";
  if ((p.caption.match(/#\w+/g) ?? []).length > 30) return "Instagram allows up to 30 hashtags.";
  if (Number.isNaN(Date.parse(p.publishAt))) return "Pick a date and time.";
  if (p.status === "scheduled" && Date.parse(p.publishAt) < Date.now() - 60_000) return "That time has passed. Pick a time in the future, or use Publish now.";
  return null;
}

export async function savePost(p: PostInput): Promise<{ error: string | null; id?: string }> {
  const account = await ctx();
  const problem = check(p);
  if (problem) return { error: problem };
  const row = {
    account_id: account.id,
    kind: p.kind,
    caption: p.kind === "story" ? "" : p.caption.trim(),
    media: p.media,
    publish_at: new Date(p.publishAt).toISOString(),
    status: p.status,
    error: null,
    container_id: null,
    attempts: 0,
    updated_at: new Date().toISOString(),
  };
  if (p.id) {
    const { error } = await db().from("scheduled_posts").update(row).eq("id", p.id).eq("account_id", account.id).in("status", ["draft", "scheduled", "failed"]);
    if (error) return { error: error.message };
    revalidatePath("/dashboard/posts");
    return { error: null, id: p.id };
  }
  const { data, error } = await db().from("scheduled_posts").insert(row).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/dashboard/posts");
  return { error: null, id: data.id };
}

/** Saves, then publishes straight away. */
export async function publishNow(p: PostInput): Promise<{ error: string | null; id?: string; result?: string }> {
  const saved = await savePost({ ...p, status: "scheduled", publishAt: new Date().toISOString() });
  if (saved.error || !saved.id) return saved;
  const result = await runPost(saved.id);
  if (result === "failed") {
    const { data } = await db().from("scheduled_posts").select("error").eq("id", saved.id).single();
    return { error: data?.error ?? "Publishing failed.", id: saved.id };
  }
  return { error: null, id: saved.id, result };
}

export async function deletePost(id: string): Promise<{ error: string | null }> {
  const account = await ctx();
  const { data: post } = await db().from("scheduled_posts").select("media,status").eq("id", id).eq("account_id", account.id).maybeSingle();
  if (!post) return { error: "Post not found." };
  if (post.status === "publishing") return { error: "This post is publishing right now." };
  // Published posts stay on Instagram; this only clears TOKAA's copy.
  const paths = (post.media as PostMedia[]).map((m) => m.path).filter(Boolean);
  if (paths.length) await db().storage.from(BUCKET).remove(paths);
  await db().from("scheduled_posts").delete().eq("id", id);
  revalidatePath("/dashboard/posts");
  return { error: null };
}
