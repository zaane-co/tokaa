"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require";
import { db } from "@/lib/supabase/admin";

const postSchema = z.object({
  kind: z.enum(["changelog", "guide"]),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes in the link, like my-first-guide."),
  title: z.string().trim().min(1, "Add a title.").max(160),
  summary: z.string().trim().max(400),
  body: z.string().max(100_000),
  tag: z.string().trim().max(30),
  cover_url: z.string().trim().max(1000).refine((u) => !u || /^https:\/\//.test(u), "The cover image must be a full https:// address."),
  status: z.enum(["draft", "published"]),
  published_at: z.string().min(1, "Pick a date."),
});

export type SitePostInput = z.input<typeof postSchema>;

function refresh(kind: string, slug?: string) {
  const base = kind === "guide" ? "/blog" : "/changelog";
  revalidatePath(base);
  if (slug) revalidatePath(`${base}/${slug}`);
  revalidatePath("/dashboard/site");
}

/** Creates (id null) or updates a website post. */
export async function saveSitePost(id: string | null, input: SitePostInput): Promise<{ error?: string; id?: string }> {
  await requireUser();
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the fields." };
  const row = { ...parsed.data, cover_url: parsed.data.cover_url || null, published_at: new Date(parsed.data.published_at).toISOString(), updated_at: new Date().toISOString() };
  const q = id ? db().from("site_posts").update(row).eq("id", id).select("id").single() : db().from("site_posts").insert(row).select("id").single();
  const { data, error } = await q;
  if (error) return { error: error.code === "23505" ? "Another post already uses this link. Change the link." : error.message };
  refresh(row.kind, row.slug);
  return { id: data.id };
}

export async function deleteSitePost(id: string) {
  await requireUser();
  const { data } = await db().from("site_posts").delete().eq("id", id).select("kind, slug").maybeSingle();
  if (data) refresh(data.kind, data.slug);
  redirect("/dashboard/site");
}
