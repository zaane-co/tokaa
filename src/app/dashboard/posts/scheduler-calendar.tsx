"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, CircleDashed, Clapperboard, ImageIcon, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ScheduledPost } from "@/lib/supabase/types";

type View = "day" | "week" | "month";
type Post = Pick<ScheduledPost, "id" | "kind" | "caption" | "media" | "publish_at" | "status" | "updated_at" | "error">;

const RED = "#F00D46";
const HOUR = 64; // px per hour in the time grid
const KIND = { post: ["Post", ImageIcon], reel: ["Reel", Clapperboard], story: ["Story", CircleDashed] } as const;
// Solid colors only: the bar on each post and the status dot.
const STATUS: Record<ScheduledPost["status"], { label: string; color: string }> = {
  scheduled: { label: "Scheduled", color: "#18181b" },
  publishing: { label: "Publishing", color: "#f59e0b" },
  published: { label: "Published", color: "#16a34a" },
  failed: { label: "Failed", color: RED },
  draft: { label: "Draft", color: "#a1a1aa" },
};

const noop = () => () => {};
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const startOfWeek = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7)); // Monday
const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 60) return `Edited ${Math.max(mins, 1)}m ago`;
  if (mins < 60 * 24) return `Edited ${Math.round(mins / 60)}h ago`;
  const days = Math.round(mins / 1440);
  return days === 1 ? "Edited yesterday" : `Edited ${days} days ago`;
}

function Thumb({ p, className }: { p: Post; className?: string }) {
  const m = p.media[0];
  return (
    <div className={cn("shrink-0 overflow-hidden bg-zinc-200", className)}>
      {m?.type === "video" ? (
        <video src={m.url} muted preload="metadata" className="size-full object-cover" />
      ) : m ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.url} alt="" className="size-full object-cover" />
      ) : null}
    </div>
  );
}

export function SchedulerCalendar({ posts, username }: { posts: Post[]; username: string }) {
  const mounted = useMounted();
  if (!mounted) return <div className="h-[80vh]" />;
  return <Calendar posts={posts} username={username} />;
}

function Calendar({ posts, username }: { posts: Post[]; username: string }) {
  const router = useRouter();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [slot, setSlot] = useState<{ at: Date; x: number; y: number } | null>(null);
  const [side, setSide] = useState<"drafts" | "upcoming">(() => (posts.some((p) => p.status === "draft") ? "drafts" : "upcoming"));
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    // Keeps the current-time line and "today" fresh.
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const onCalendar = useMemo(() => posts.filter((p) => p.status !== "draft").map((p) => ({ ...p, at: new Date(p.publish_at) })), [posts]);
  const drafts = posts.filter((p) => p.status === "draft").sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const upcoming = posts.filter((p) => p.status === "scheduled" || p.status === "publishing").sort((a, b) => a.publish_at.localeCompare(b.publish_at));
  const weekAgo = now.getTime() - 7 * 86_400_000;
  const stats = [
    { label: "Scheduled", sub: "Waiting to go out", value: upcoming.length },
    { label: "Published", sub: "Last 7 days", value: posts.filter((p) => p.status === "published" && new Date(p.publish_at).getTime() > weekAgo).length },
    { label: "Needs attention", sub: "Failed to publish", value: posts.filter((p) => p.status === "failed").length, alert: true },
    { label: "Drafts", sub: "Not scheduled yet", value: drafts.length },
  ];

  const days = view === "day" ? [anchor] : Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i));
  const step = (dir: 1 | -1) =>
    setAnchor((a) => (view === "month" ? new Date(a.getFullYear(), a.getMonth() + dir, 1) : addDays(a, dir * (view === "week" ? 7 : 1))));
  const label =
    view === "month"
      ? anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" })
      : view === "day"
        ? anchor.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        : `${days[0].toLocaleDateString(undefined, { day: "numeric", month: "short" })} - ${days[6].toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;

  const newPost = (at: Date, kind: ScheduledPost["kind"]) => router.push(`/dashboard/posts/new?at=${encodeURIComponent(at.toISOString())}&kind=${kind}`);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Content calendar</h1>
          <p className="mt-1 text-zinc-500">Plan, schedule and track posts, reels and stories for @{username}.</p>
        </div>
        <Link href="/dashboard/posts/new" className="flex shrink-0 items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 font-medium text-white hover:bg-zinc-800">
          <Plus className="size-5" /> New post
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-3 rounded-2xl border bg-white px-5 py-4">
            <div>
              <p className="font-semibold">{s.label}</p>
              <p className="text-sm text-zinc-500">{s.sub}</p>
            </div>
            <p className="flex items-center gap-2 text-3xl font-semibold tabular-nums">
              {s.value}
              {s.alert && s.value > 0 && <span className="size-2.5 rounded-full" style={{ background: RED }} />}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setAnchor(startOfDay(new Date()))} className="rounded-xl border bg-white px-4 py-2 text-sm font-medium hover:border-zinc-400">
          Today
        </button>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous" onClick={() => step(-1)} className="rounded-full border bg-white p-1.5 hover:border-zinc-400">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="Next" onClick={() => step(1)} className="rounded-full border bg-white p-1.5 hover:border-zinc-400">
            <ChevronRight className="size-4" />
          </button>
        </div>
        <span className="text-lg font-semibold">{label}</span>
        <div className="ml-auto flex rounded-xl bg-zinc-100 p-1 text-sm">
          {(["day", "week", "month"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn("rounded-lg px-4 py-1.5 capitalize", v === view ? "bg-zinc-950 font-medium text-white" : "text-zinc-600 hover:text-zinc-900")}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-5">
        <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border bg-white">
          {view === "month" ? (
            <MonthGrid anchor={anchor} posts={onCalendar} now={now} onPick={(d) => setSlot({ at: d, x: -1, y: -1 })} />
          ) : (
            <TimeGrid days={days} posts={onCalendar} now={now} onPick={(at, x, y) => setSlot({ at, x, y })} />
          )}
        </div>

        <aside className="hidden w-72 shrink-0 flex-col rounded-2xl border bg-white xl:flex">
          <div className="flex gap-1 p-3">
            {(
              [
                ["drafts", `Drafts (${drafts.length})`],
                ["upcoming", `Upcoming (${upcoming.length})`],
              ] as const
            ).map(([k, t]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSide(k)}
                className={cn("flex-1 rounded-xl py-2 text-sm", side === k ? "bg-zinc-950 font-medium text-white" : "text-zinc-600 hover:bg-zinc-100")}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="flex max-h-[720px] flex-col gap-3 overflow-y-auto px-3 pb-3">
            {(side === "drafts" ? drafts : upcoming).map((p) => {
              const [kindLabel, Icon] = KIND[p.kind];
              return (
                <Link key={p.id} href={`/dashboard/posts/${p.id}`} className="flex gap-3 rounded-xl border p-2.5 hover:border-zinc-400">
                  <Thumb p={p} className="size-16 rounded-lg" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-center gap-1.5 text-xs text-zinc-500">
                      <Icon className="size-3.5" /> {kindLabel}
                    </span>
                    <span className="line-clamp-2 text-sm">{p.caption || (p.kind === "story" ? "Story" : "No caption")}</span>
                    <span className="text-xs text-zinc-500">
                      {side === "drafts" ? ago(p.updated_at) : new Date(p.publish_at).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </span>
                  </div>
                </Link>
              );
            })}
            {(side === "drafts" ? drafts : upcoming).length === 0 && (
              <p className="px-2 py-10 text-center text-sm text-zinc-500">{side === "drafts" ? "No drafts. Save a post as a draft to keep it here." : "Nothing scheduled yet."}</p>
            )}
          </div>
        </aside>
      </div>

      {slot && <NewSlot at={slot.at} x={slot.x} y={slot.y} onClose={() => setSlot(null)} onPick={(k) => newPost(slot.at, k)} />}
    </div>
  );
}

type CalPost = Post & { at: Date };

function TimeGrid({ days, posts, now, onPick }: { days: Date[]; posts: CalPost[]; now: Date; onPick: (at: Date, x: number, y: number) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Open around the first post of the range, or 8 AM.
    const inRange = posts.filter((p) => days.some((d) => sameDay(d, p.at)));
    const first = inRange.length ? Math.min(...inRange.map((p) => p.at.getHours())) : 8;
    scroller.current?.scrollTo({ top: Math.max(0, Math.min(first, 8) - 1) * HOUR });
    // Only on mount and when the range changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0].getTime(), days.length]);

  const cols = `64px repeat(${days.length}, minmax(0, 1fr))`;
  return (
    <div className="flex flex-col">
      <div className="grid border-b" style={{ gridTemplateColumns: cols }}>
        <div />
        {days.map((d) => {
          const today = sameDay(d, now);
          const count = posts.filter((p) => sameDay(p.at, d)).length;
          return (
            <div key={d.toISOString()} className="flex items-center gap-2.5 border-l px-3 py-3">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg text-lg font-semibold", today && "text-white")} style={today ? { background: RED } : undefined}>
                {d.getDate()}
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="text-xs font-semibold uppercase">{d.toLocaleDateString(undefined, { weekday: days.length === 1 ? "long" : "short" })}</span>
                {count > 0 && <span className="whitespace-nowrap text-xs text-zinc-500">{count === 1 ? "1 post" : `${count} posts`}</span>}
              </span>
            </div>
          );
        })}
      </div>
      <div ref={scroller} className="relative h-[640px] overflow-y-auto">
        <div className="grid" style={{ gridTemplateColumns: cols, height: HOUR * 24 }}>
          <div className="relative">
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] text-zinc-400" style={{ top: h * HOUR }}>
                {h === 0 ? "" : new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: "numeric" })}
              </span>
            ))}
          </div>
          {days.map((d) => {
            const isToday = sameDay(d, now);
            const dayPosts = posts.filter((p) => sameDay(p.at, d)).sort((a, b) => a.at.getTime() - b.at.getTime());
            return (
              <div
                key={d.toISOString()}
                className="relative cursor-pointer border-l"
                style={{ backgroundImage: `repeating-linear-gradient(to bottom, #ececec 0 1px, transparent 1px ${HOUR}px)` }}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const mins = Math.floor(((e.clientY - rect.top) / HOUR) * 2) * 30; // snap to 30 min
                  const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, mins);
                  onPick(at, e.clientX, e.clientY);
                }}
              >
                {Array.from(new Set(dayPosts.map((p) => p.at.getHours()))).map((h) => {
                  // Posts in the same hour stack as a list inside that hour.
                  const inHour = dayPosts.filter((p) => p.at.getHours() === h);
                  const shown = inHour.length > 2 ? inHour.slice(0, 1) : inHour;
                  return (
                    <div key={h} className="absolute inset-x-1 flex flex-col gap-1" style={{ top: h * HOUR + 3, height: HOUR - 6 }}>
                      {shown.map((p) => {
                        const st = STATUS[p.status];
                        return (
                          <Link
                            key={p.id}
                            href={`/dashboard/posts/${p.id}`}
                            onClick={(e) => e.stopPropagation()}
                            title={`${st.label}: ${p.caption || KIND[p.kind][0]}`}
                            className="flex h-[26px] items-center gap-1.5 overflow-hidden rounded-md border bg-white pr-1.5 text-xs shadow-sm hover:border-zinc-400"
                          >
                            <span className="h-full w-1 shrink-0" style={{ background: st.color }} />
                            {days.length === 1 && <Thumb p={p} className="size-5 rounded" />}
                            <span className="shrink-0 font-semibold">{time(p.at)}</span>
                            <span className="truncate text-zinc-600">{p.caption || KIND[p.kind][0]}</span>
                          </Link>
                        );
                      })}
                      {inHour.length > 2 && <span className="px-1.5 text-xs font-medium text-zinc-500">+{inHour.length - 1} more this hour</span>}
                    </div>
                  );
                })}
                {isToday && (
                  <div className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: (now.getHours() + now.getMinutes() / 60) * HOUR }}>
                    <span className="-ml-1 size-2 rounded-full" style={{ background: RED }} />
                    <span className="h-px flex-1" style={{ background: RED }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MonthGrid({ anchor, posts, now, onPick }: { anchor: Date; posts: CalPost[]; now: Date; onPick: (d: Date) => void }) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weekdays = Array.from({ length: 7 }, (_, i) => addDays(start, i).toLocaleDateString(undefined, { weekday: "short" }));
  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-7 border-b">
        {weekdays.map((w) => (
          <span key={w} className="py-2.5 text-center text-sm text-zinc-500">{w}</span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          const inMonth = d.getMonth() === anchor.getMonth();
          const today = sameDay(d, now);
          const list = posts.filter((p) => sameDay(p.at, d)).sort((a, b) => a.at.getTime() - b.at.getTime());
          return (
            <div
              key={d.toISOString()}
              onClick={() => onPick(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 10))}
              className={cn("flex min-h-32 cursor-pointer flex-col gap-1.5 p-2.5 hover:bg-zinc-50", i % 7 && "border-l", i >= 7 && "border-t")}
            >
              <span
                className={cn("flex size-7 items-center justify-center rounded-md text-sm font-medium", !inMonth && "text-zinc-400", today && "text-white")}
                style={today ? { background: RED } : undefined}
              >
                {String(d.getDate()).padStart(2, "0")}
              </span>
              {list.slice(0, 3).map((p) => (
                <Link key={p.id} href={`/dashboard/posts/${p.id}`} onClick={(e) => e.stopPropagation()} className="flex flex-col rounded-md px-1 py-0.5 text-xs hover:bg-zinc-100">
                  <span className="text-zinc-500">{time(p.at)}</span>
                  <span className="flex items-center gap-1.5 truncate">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: STATUS[p.status].color }} />
                    <span className="truncate">{p.caption || KIND[p.kind][0]}</span>
                  </span>
                </Link>
              ))}
              {list.length > 3 && <span className="px-1 text-xs font-medium text-zinc-500">+{list.length - 3} more</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function NewSlot({ at, x, y, onClose, onPick }: { at: Date; x: number; y: number; onClose: () => void; onPick: (k: ScheduledPost["kind"]) => void }) {
  const placed = x >= 0;
  const style = placed
    ? { left: Math.min(x + 12, window.innerWidth - 336), top: Math.min(Math.max(y - 40, 16), window.innerHeight - 300) }
    : undefined;
  return (
    <div className="fixed inset-0 z-50" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn("absolute w-80 overflow-hidden rounded-2xl border bg-white shadow-xl", !placed && "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2")}
        style={style}
      >
        <div className="flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-white" style={{ background: RED }}>
          New post
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-0.5 hover:bg-[#c90a3a]">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex flex-col gap-4 p-4">
          <div>
            <p className="font-semibold">{at.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
            <p className="text-sm text-zinc-500">{time(at)}</p>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm text-zinc-500">What are you posting?</p>
            {(Object.keys(KIND) as ScheduledPost["kind"][]).map((k) => {
              const [kLabel, Icon] = KIND[k];
              return (
                <button key={k} type="button" onClick={() => onPick(k)} className="flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium hover:border-zinc-950">
                  <Icon className="size-4" /> {kLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
