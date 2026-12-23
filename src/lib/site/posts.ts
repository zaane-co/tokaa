import "server-only";
import { db } from "@/lib/supabase/admin";

export type SitePost = {
  id: string;
  kind: "changelog" | "guide";
  slug: string;
  title: string;
  summary: string;
  body: string;
  tag: string;
  cover_url: string | null;
  status: "draft" | "published";
  published_at: string;
  updated_at: string;
};

const COLS = "id, kind, slug, title, summary, body, tag, cover_url, status, published_at, updated_at";

/** Published posts of one kind, newest first. */
export async function publishedPosts(kind: SitePost["kind"], limit = 100): Promise<SitePost[]> {
  const { data } = await db()
    .from("site_posts")
    .select(COLS)
    .eq("kind", kind)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as SitePost[];
}

/** One published post, or null. */
export async function publishedPost(kind: SitePost["kind"], slug: string): Promise<SitePost | null> {
  const { data } = await db()
    .from("site_posts")
    .select(COLS)
    .eq("kind", kind)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  return (data as SitePost | null) ?? null;
}
