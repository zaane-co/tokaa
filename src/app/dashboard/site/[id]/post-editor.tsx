"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Markdown } from "@/lib/site/markdown";
import { cn } from "@/lib/utils";
import { deleteSitePost, saveSitePost, type SitePostInput } from "../actions";

type Post = Required<{ [K in keyof SitePostInput]: string }>;

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
// The date input wants YYYY-MM-DD in local time.
const dayOf = (iso: string) => {
  const d = iso ? new Date(iso) : new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const field = "w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-[15px] outline-none focus:border-zinc-900";
const TAGS: Record<string, string[]> = { changelog: ["New", "Improved", "Fixed"], guide: ["Growth", "How-to", "Tips"] };

export function PostEditor({ id, initial }: { id: string | null; initial: Post }) {
  const router = useRouter();
  const [p, setP] = useState<Post>({ ...initial, published_at: dayOf(initial.published_at) });
  const [slugTouched, setSlugTouched] = useState(!!initial.slug);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (patch: Partial<Post>) => { setP((x) => ({ ...x, ...patch })); setMsg(null); };
  const base = p.kind === "guide" ? "/blog" : "/changelog";

  const save = (status: "draft" | "published") =>
    start(async () => {
      const res = await saveSitePost(id, { ...p, status } as SitePostInput);
      if (res.error) return setMsg({ error: res.error });
      setP((x) => ({ ...x, status }));
      setMsg({ ok: status === "published" ? "Published. It's on the website." : "Saved as a draft." });
      if (!id && res.id) router.replace(`/dashboard/site/${res.id}`);
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/site" className="flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-900"><ArrowLeft className="size-4" /> Website</Link>
        <div className="flex items-center gap-2">
          {msg?.error && <span className="max-w-md text-sm text-red-600">{msg.error}</span>}
          {msg?.ok && !pending && <span className="text-sm text-emerald-700">{msg.ok}</span>}
          {id && p.status === "published" && <a href={`${base}/${p.slug}`} target="_blank" rel="noreferrer" className="h-10 rounded-xl px-3 text-sm leading-10 text-zinc-600 hover:bg-zinc-100">View</a>}
          {id && (
            <button type="button" disabled={pending} onClick={() => confirm("Delete this post?") && start(() => deleteSitePost(id))} className="flex size-10 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 hover:text-red-600" aria-label="Delete post">
              <Trash2 className="size-4" />
            </button>
          )}
          <button type="button" disabled={pending} onClick={() => save("draft")} className="h-10 rounded-xl border border-zinc-300 bg-white px-4 text-sm font-medium hover:bg-zinc-50">
            {p.status === "published" ? "Unpublish" : "Save draft"}
          </button>
          <button type="button" disabled={pending} onClick={() => save("published")} className="h-10 rounded-xl bg-[#F00D46] px-5 text-sm font-medium text-white hover:bg-[#d60b3e]">
            {pending ? "Saving..." : p.status === "published" ? "Update" : "Publish"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-4 rounded-2xl border bg-white p-6">
          <input
            value={p.title}
            placeholder="Title"
            onChange={(e) => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })}
            className="w-full text-3xl font-bold tracking-tight outline-none placeholder:text-zinc-300"
          />
          <textarea value={p.summary} onChange={(e) => set({ summary: e.target.value })} rows={2} maxLength={400} placeholder="One or two sentences shown on cards and under the title" className={cn(field, "resize-none")} />
          <div className="flex items-center justify-between border-b pb-2">
            <div className="flex gap-1 rounded-lg bg-[#ececec] p-1 text-sm">
              {(["write", "preview"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setTab(t)} className={cn("rounded-md px-3 py-1", tab === t ? "bg-[#18181b] text-white" : "text-zinc-600")}>{t === "write" ? "Write" : "Preview"}</button>
              ))}
            </div>
            <span className="text-xs text-zinc-500">## Heading · **bold** · - list · 1. steps · [text](https://link) · ![](image link)</span>
          </div>
          {tab === "write" ? (
            <textarea value={p.body} onChange={(e) => set({ body: e.target.value })} rows={24} placeholder="Write the post..." className={cn(field, "min-h-[480px] font-mono text-[14px] leading-relaxed")} />
          ) : (
            <div className="min-h-[480px] rounded-xl bg-[#050507] p-8">
              {p.body.trim() ? <Markdown source={p.body} /> : <p className="text-zinc-500">Nothing to preview yet.</p>}
            </div>
          )}
        </div>

        <aside className="flex h-fit flex-col gap-5 rounded-2xl border bg-white p-6">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Where it goes
            <select value={p.kind} onChange={(e) => set({ kind: e.target.value, tag: TAGS[e.target.value][0] })} className={field}>
              <option value="changelog">Changelog</option>
              <option value="guide">Blog guide</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Link
            <div className="flex items-center rounded-xl border border-zinc-300 bg-white pl-3.5 text-[15px] focus-within:border-zinc-900">
              <span className="text-zinc-400">{base}/</span>
              <input value={p.slug} onChange={(e) => { setSlugTouched(true); set({ slug: e.target.value }); }} className="w-full bg-transparent py-2.5 pr-3.5 outline-none" />
            </div>
          </label>
          <div className="flex flex-col gap-1.5 text-sm font-medium">
            Tag
            <div className="flex flex-wrap gap-2">
              {TAGS[p.kind].map((t) => (
                <button key={t} type="button" onClick={() => set({ tag: t })} className={cn("rounded-lg px-3 py-1.5 text-sm", p.tag === t ? "bg-[#18181b] text-white" : "bg-[#ececec] text-zinc-700")}>{t}</button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Date
            <input type="date" value={p.published_at} onChange={(e) => set({ published_at: e.target.value })} className={field} />
            <span className="text-xs font-normal text-zinc-500">A future date keeps it hidden until that day.</span>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Cover image link (optional)
            <input value={p.cover_url} onChange={(e) => set({ cover_url: e.target.value })} placeholder="https://" className={field} />
          </label>
          <p className="text-sm text-zinc-500">Status: <span className="font-medium text-zinc-900">{p.status === "published" ? "Published" : "Draft"}</span></p>
        </aside>
      </div>
    </div>
  );
}
