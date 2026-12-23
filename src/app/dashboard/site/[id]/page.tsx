import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/require";
import { db } from "@/lib/supabase/admin";
import { PostEditor } from "./post-editor";

export default async function EditSitePost({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string }> }) {
  await requireUser();
  const { id } = await params;
  if (id === "new") {
    const { kind } = await searchParams;
    return <PostEditor id={null} initial={{ kind: kind === "guide" ? "guide" : "changelog", slug: "", title: "", summary: "", body: "", tag: kind === "guide" ? "Growth" : "New", cover_url: "", status: "draft", published_at: "" }} />;
  }
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data } = await db().from("site_posts").select("kind, slug, title, summary, body, tag, cover_url, status, published_at").eq("id", id).maybeSingle();
  if (!data) notFound();
  return <PostEditor id={id} initial={{ ...data, cover_url: data.cover_url ?? "" }} />;
}
