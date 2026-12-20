import Link from "next/link";
import { CalendarClock, CircleDashed, Clapperboard, ImageIcon, Plus } from "lucide-react";
import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import type { ScheduledPost } from "@/lib/supabase/types";
import { LocalTime } from "./local-time";

const KIND = { post: ["Post", ImageIcon], reel: ["Reel", Clapperboard], story: ["Story", CircleDashed] } as const;
const STATUS: Record<ScheduledPost["status"], [string, string]> = {
  scheduled: ["Scheduled", "bg-[#2563eb] text-white"],
  publishing: ["Publishing", "bg-[#f59e0b] text-white"],
  published: ["Published", "bg-[#16a34a] text-white"],
  failed: ["Failed", "bg-[#F00D46] text-white"],
  draft: ["Draft", "bg-[#e4e4e4] text-zinc-700"],
};

function Row({ p }: { p: ScheduledPost }) {
  const [label, Icon] = KIND[p.kind];
  const m = p.media[0];
  const [status, cls] = STATUS[p.status];
  return (
    <Link href={`/dashboard/posts/${p.id}`} className="flex items-center gap-4 rounded-2xl border bg-white p-3 pr-5 hover:border-zinc-400">
      <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-[#f3f3f3]">
        {m?.type === "video" ? (
          <video src={m.url} muted preload="metadata" className="size-full object-cover" />
        ) : m ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.url} alt="" className="size-full object-cover" />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm text-zinc-500">
          <Icon className="size-4" /> {label}{p.media.length > 1 ? ` · ${p.media.length} items` : ""}
        </p>
        <p className="mt-0.5 truncate">{p.caption || <span className="text-zinc-400">{p.kind === "story" ? "Story" : "No caption"}</span>}</p>
        {p.status === "failed" && p.error && <p className="mt-0.5 truncate text-sm text-[#F00D46]">{p.error}</p>}
      </div>
      <span className="shrink-0 text-sm text-zinc-600"><LocalTime iso={p.publish_at} /></span>
      <span className={`w-24 shrink-0 rounded-md px-2 py-0.5 text-center text-xs font-semibold ${cls}`}>{status}</span>
    </Link>
  );
}

export default async function PostsPage() {
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const { data } = await db().from("scheduled_posts").select("*").eq("account_id", current.id).order("publish_at", { ascending: true }).limit(200);
  const posts = data ?? [];
  const groups: [string, ScheduledPost[]][] = [
    ["Coming up", posts.filter((p) => p.status === "scheduled" || p.status === "publishing")],
    ["Needs attention", posts.filter((p) => p.status === "failed")],
    ["Drafts", posts.filter((p) => p.status === "draft")],
    ["Published", posts.filter((p) => p.status === "published").reverse()],
  ];
  return (
    <>
      <PageHeader title="Scheduler" sub={`Plan posts, reels and stories for @${current.username ?? "account"}.`}>
        <Link href="/dashboard/posts/new" className="flex items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 py-2.5 font-medium text-white hover:bg-[#1d4ed8]">
          <Plus className="size-4" /> New post
        </Link>
      </PageHeader>
      {posts.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border bg-[#f7f7f7] px-6 py-20 text-center">
          <CalendarClock className="size-8 text-zinc-400" />
          <p className="text-lg font-semibold">Nothing scheduled yet</p>
          <p className="max-w-md text-zinc-500">Add a photo, carousel, reel or story, pick a time, and TOKAA posts it for you.</p>
          <Link href="/dashboard/posts/new" className="mt-2 rounded-lg bg-[#2563eb] px-4 py-2.5 font-medium text-white">Schedule your first post</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.filter(([, list]) => list.length).map(([title, list]) => (
            <section key={title} className="flex flex-col gap-2">
              <h2 className="text-sm font-medium text-zinc-500">{title} ({list.length})</h2>
              {list.map((p) => <Row key={p.id} p={p} />)}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
