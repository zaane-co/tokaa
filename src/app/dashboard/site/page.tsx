import Link from "next/link";
import { ExternalLink, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/require";
import { db } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/dashboard/no-account";
import { cn } from "@/lib/utils";

const fmt = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function SitePostsPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requireUser();
  const { kind = "all" } = await searchParams;
  let q = db().from("site_posts").select("id, kind, slug, title, tag, status, published_at").order("published_at", { ascending: false });
  if (kind === "changelog" || kind === "guide") q = q.eq("kind", kind);
  const { data: posts } = await q;
  const tabs: [string, string][] = [["all", "All"], ["changelog", "Changelog"], ["guide", "Blog"]];

  return (
    <div>
      <PageHeader title="Website" sub="Changelog entries and blog guides on the TOKAA website.">
        <Link href="/dashboard/site/new?kind=changelog" className="flex h-10 items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 text-sm font-medium hover:bg-zinc-50"><Plus className="size-4" /> Changelog entry</Link>
        <Link href="/dashboard/site/new?kind=guide" className="flex h-10 items-center gap-2 rounded-xl bg-[#18181b] px-4 text-sm font-medium text-white hover:bg-black"><Plus className="size-4" /> Blog guide</Link>
      </PageHeader>
      <div className="mb-4 flex gap-1 rounded-xl bg-[#ececec] p-1 text-sm w-fit">
        {tabs.map(([k, l]) => (
          <Link key={k} href={`/dashboard/site?kind=${k}`} className={cn("rounded-lg px-4 py-1.5", kind === k ? "bg-[#18181b] font-medium text-white" : "text-zinc-600 hover:text-zinc-900")}>{l}</Link>
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border bg-white">
        {(posts ?? []).length === 0 && <p className="p-10 text-center text-zinc-500">No posts yet.</p>}
        {(posts ?? []).map((p, i) => (
          <div key={p.id} className={cn("flex items-center gap-4 px-5 py-4", i > 0 && "border-t")}>
            <span className={cn("w-24 shrink-0 rounded-md px-2 py-0.5 text-center text-xs font-medium", p.kind === "guide" ? "bg-[#18181b] text-white" : "bg-[#e4e4e4] text-zinc-800")}>
              {p.kind === "guide" ? "Blog" : "Changelog"}
            </span>
            <Link href={`/dashboard/site/${p.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{p.title}</Link>
            {p.tag && <span className="hidden text-sm text-zinc-500 sm:inline">{p.tag}</span>}
            <span className="w-28 shrink-0 text-sm text-zinc-500">{fmt(p.published_at)}</span>
            <span className={cn("w-20 shrink-0 rounded-md px-2 py-0.5 text-center text-xs font-medium text-white", p.status === "published" ? "bg-[#16a34a]" : "bg-[#a1a1aa]")}>
              {p.status === "published" ? "Live" : "Draft"}
            </span>
            {p.status === "published" ? (
              <a href={`/${p.kind === "guide" ? "blog" : "changelog"}/${p.slug}`} target="_blank" rel="noreferrer" aria-label="Open on the website" className="text-zinc-400 hover:text-zinc-900"><ExternalLink className="size-4" /></a>
            ) : <span className="w-4" />}
          </div>
        ))}
      </div>
    </div>
  );
}
