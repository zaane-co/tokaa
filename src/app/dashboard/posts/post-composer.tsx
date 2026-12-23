"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Bookmark, CircleDashed, Clapperboard, Heart, ImageIcon, Loader2, MessageCircle, Plus, Send, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PostMedia, ScheduledPost } from "@/lib/supabase/types";
import { deletePost, publishNow, savePost, uploadUrl, type PostInput } from "./actions";

type Kind = ScheduledPost["kind"];
const KINDS: { v: Kind; icon: typeof ImageIcon; title: string; sub: string }[] = [
  { v: "post", icon: ImageIcon, title: "Post", sub: "A photo, or up to 10 as a carousel" },
  { v: "reel", icon: Clapperboard, title: "Reel", sub: "One video, 3 seconds to 15 minutes" },
  { v: "story", icon: CircleDashed, title: "Story", sub: "One photo or video, gone after 24 hours" },
];
const MAX_VIDEO = 50 * 1024 * 1024; // storage limit on the free plan

/** "2026-12-21T09:00" in the browser's own time zone. */
function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * Instagram takes JPEG only, 320 to 1440 px wide, and feed posts must sit
 * between 4:5 and 1.91:1. Converts and centre-crops in the browser.
 */
async function prepareImage(file: File, kind: Kind): Promise<Blob> {
  const img = await createImageBitmap(file);
  let sw = img.width;
  let sh = img.height;
  if (kind === "post") {
    const ratio = sw / sh;
    if (ratio < 0.8) sh = Math.round(sw / 0.8);
    if (ratio > 1.91) sw = Math.round(sh * 1.91);
  }
  const scale = Math.min(1, 1440 / sw);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const g = canvas.getContext("2d");
  if (!g) throw new Error("Could not read this photo.");
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not convert this photo."))), "image/jpeg", 0.9));
}

async function upload(file: File, kind: Kind): Promise<PostMedia> {
  const isVideo = file.type.startsWith("video/");
  if (!isVideo && !file.type.startsWith("image/")) throw new Error(`${file.name} is not a photo or video.`);
  if (isVideo && file.size > MAX_VIDEO) throw new Error(`${file.name} is over 50 MB. Export a smaller version and try again.`);
  const body: Blob = isVideo ? file : await prepareImage(file, kind);
  const type = isVideo ? (file.type === "video/quicktime" ? "video/quicktime" : "video/mp4") : "image/jpeg";
  const target = await uploadUrl(type);
  if ("error" in target) throw new Error(target.error);
  const res = await fetch(target.signedUrl, {
    method: "PUT",
    body,
    headers: { "content-type": type, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
  });
  if (!res.ok) throw new Error(`Upload failed (${res.status}). Try again.`);
  return { url: target.url, path: target.path, type: isVideo ? "video" : "image" };
}

function Media({ m, className }: { m: PostMedia; className?: string }) {
  return m.type === "video" ? (
    <video src={m.url} muted playsInline loop autoPlay className={cn("object-cover", className)} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- user upload on storage
    <img src={m.url} alt="" className={cn("object-cover", className)} />
  );
}

function Preview({ kind, media, caption, account }: { kind: Kind; media: PostMedia[]; caption: string; account: { username: string; picture: string | null } }) {
  const [i, setI] = useState(0);
  const m = media[Math.min(i, media.length - 1)];
  const avatar = account.picture ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={account.picture} alt="" className="size-8 rounded-full object-cover" />
  ) : (
    <span className="size-8 rounded-full bg-zinc-600" />
  );
  const empty = <div className="flex size-full items-center justify-center text-sm text-zinc-500">Your {kind} shows here</div>;
  return (
    <div className="relative h-[620px] w-[310px] rounded-[44px] border-[10px] border-[#1d1f1d] bg-black shadow-2xl">
      <div className="absolute top-2 left-1/2 z-10 h-6 w-24 -translate-x-1/2 rounded-full bg-black" />
      <div className="size-full overflow-hidden rounded-[34px] bg-[#0b0b0b] text-white">
        {kind === "post" ? (
          <div className="flex h-full flex-col pt-12">
            <div className="flex items-center gap-2 px-3 pb-2 text-sm font-semibold">{avatar}{account.username}</div>
            <div className="relative aspect-[4/5] w-full bg-[#1d1f1d]">
              {m ? <Media m={m} className="size-full" /> : empty}
              {media.length > 1 && (
                <>
                  <span className="absolute top-2 right-2 rounded-full bg-black px-2 py-0.5 text-xs">{Math.min(i, media.length - 1) + 1}/{media.length}</span>
                  {i > 0 && <button type="button" aria-label="Previous" onClick={() => setI(i - 1)} className="absolute top-1/2 left-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black"><ArrowLeft className="size-4" /></button>}
                  {i < media.length - 1 && <button type="button" aria-label="Next" onClick={() => setI(i + 1)} className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black"><ArrowRight className="size-4" /></button>}
                </>
              )}
            </div>
            <div className="flex items-center gap-4 px-3 pt-3"><Heart className="size-6" /><MessageCircle className="size-6" /><Send className="size-6" /><Bookmark className="ml-auto size-6" /></div>
            <p className="line-clamp-4 px-3 pt-2 text-[13px] whitespace-pre-wrap"><span className="font-semibold">{account.username}</span> {caption}</p>
          </div>
        ) : (
          <div className="relative size-full">
            {m ? <Media m={m} className="size-full" /> : empty}
            <div className="absolute inset-x-0 top-0 flex items-center gap-2 px-3 pt-12 text-sm font-semibold">
              {kind === "story" && <span className="absolute inset-x-3 top-9 h-0.5 rounded-full bg-white" />}
              {avatar}{account.username}
            </div>
            {kind === "reel" && (
              <div className="absolute inset-x-0 bottom-0 bg-black px-3 pt-2 pb-5">
                <p className="text-sm font-semibold">{account.username}</p>
                <p className="line-clamp-2 text-[13px] whitespace-pre-wrap">{caption}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function PostComposer({
  initial,
  account,
  startAt,
  startKind,
}: {
  initial: ScheduledPost | null;
  startAt?: string;
  startKind?: Kind;
  account: { username: string; picture: string | null };
}) {
  const router = useRouter();
  const locked = initial?.status === "published" || initial?.status === "publishing";
  const [kind, setKind] = useState<Kind>(initial?.kind ?? startKind ?? "post");
  const [media, setMedia] = useState<PostMedia[]>(initial?.media ?? []);
  const [caption, setCaption] = useState(initial?.caption ?? "");
  const [when, setWhen] = useState(() => {
    if (initial) return toLocalInput(new Date(initial.publish_at));
    if (startAt) return toLocalInput(new Date(startAt));
    const d = new Date(Date.now() + 60 * 60_000);
    d.setMinutes(0, 0, 0);
    return toLocalInput(d);
  });
  const [uploading, setUploading] = useState(0);
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(initial?.status === "failed" && initial.error ? { error: initial.error } : null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const single = kind !== "post";
  const accept = kind === "reel" ? "video/mp4,video/quicktime" : "image/*,video/mp4,video/quicktime";

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, single ? 1 : 10 - media.length);
    setMsg(null);
    setUploading(list.length);
    for (const f of list) {
      try {
        const m = await upload(f, kind);
        setMedia((prev) => (single ? [m] : [...prev, m].slice(0, 10)));
      } catch (err) {
        setMsg({ error: (err as Error).message });
      }
      setUploading((n) => n - 1);
    }
  };

  const move = (i: number, d: -1 | 1) =>
    setMedia((prev) => {
      const next = [...prev];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  const input = (status: PostInput["status"]): PostInput => ({
    id: initial?.id ?? null,
    kind,
    caption,
    media,
    publishAt: new Date(when).toISOString(),
    status,
  });

  const save = (status: PostInput["status"]) =>
    start(async () => {
      const res = await savePost(input(status));
      if (res.error) return setMsg({ error: res.error });
      router.push("/dashboard/posts");
    });

  const now = () =>
    start(async () => {
      const res = await publishNow(input("scheduled"));
      if (res.error) {
        setMsg({ error: res.error });
        if (res.id && !initial) router.replace(`/dashboard/posts/${res.id}`);
        return;
      }
      setMsg({ ok: res.result === "published" ? "Published on Instagram." : "Instagram is processing the video. It goes up within a few minutes." });
      setTimeout(() => router.push("/dashboard/posts"), 1500);
    });

  const remove = () =>
    start(async () => {
      if (!initial) return router.push("/dashboard/posts");
      const res = await deletePost(initial.id);
      if (res.error) return setMsg({ error: res.error });
      router.push("/dashboard/posts");
    });

  const field = "w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-[15px] outline-none focus:border-[#2563eb]";
  const busy = pending || uploading > 0;

  return (
    <div className="flex h-[calc(100vh-180px)] min-h-[680px] overflow-hidden rounded-2xl border bg-white">
      <div className="flex w-[540px] shrink-0 flex-col gap-9 overflow-y-auto border-r px-9 py-8">
        {locked && (
          <div className="rounded-xl bg-[#080A08] p-4 text-sm text-white">
            {initial?.status === "publishing" ? "Publishing on Instagram now." : "Published on Instagram."}{" "}
            {initial?.permalink && <a href={initial.permalink} target="_blank" rel="noreferrer" className="font-medium underline">Open the post</a>}
          </div>
        )}
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">What are you posting</h2>
          <div className="grid grid-cols-3 gap-2.5">
            {KINDS.map((k) => (
              <button
                key={k.v}
                type="button"
                disabled={locked}
                onClick={() => {
                  setKind(k.v);
                  if (k.v !== "post") setMedia((m) => m.slice(0, 1));
                }}
                className={cn("flex flex-col items-start gap-2 rounded-xl border-2 p-3 text-left", kind === k.v ? "border-[#2563eb] bg-white" : "border-transparent bg-[#f3f3f3] hover:bg-[#ececec]")}
              >
                <span className={cn("flex size-9 items-center justify-center rounded-lg", kind === k.v ? "bg-[#2563eb] text-white" : "bg-white")}><k.icon className="size-5" /></span>
                <span className="font-medium">{k.title}</span>
                <span className="text-xs text-zinc-500">{k.sub}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{kind === "reel" ? "Video" : single ? "Photo or video" : "Photos and videos"}</h2>
          <div className="grid grid-cols-4 gap-2">
            {media.map((m, i) => (
              <div key={m.path} className="group relative aspect-square overflow-hidden rounded-xl bg-[#f3f3f3]">
                <Media m={m} className="size-full" />
                {!locked && (
                  <div className="absolute inset-x-1 bottom-1 hidden justify-between group-hover:flex">
                    <span className="flex gap-1">
                      {i > 0 && <button type="button" aria-label="Move earlier" onClick={() => move(i, -1)} className="flex size-6 items-center justify-center rounded-full bg-white"><ArrowLeft className="size-3.5" /></button>}
                      {i < media.length - 1 && <button type="button" aria-label="Move later" onClick={() => move(i, 1)} className="flex size-6 items-center justify-center rounded-full bg-white"><ArrowRight className="size-3.5" /></button>}
                    </span>
                    <button type="button" aria-label="Remove" onClick={() => setMedia((p) => p.filter((x) => x.path !== m.path))} className="flex size-6 items-center justify-center rounded-full bg-white"><X className="size-3.5" /></button>
                  </div>
                )}
              </div>
            ))}
            {Array.from({ length: uploading }).map((_, i) => (
              <div key={`u${i}`} className="flex aspect-square items-center justify-center rounded-xl bg-[#f3f3f3] text-zinc-500"><Loader2 className="size-5 animate-spin" /></div>
            ))}
            {!locked && (single ? media.length + uploading === 0 : media.length + uploading < 10) && (
              <button type="button" onClick={() => fileRef.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-zinc-300 text-sm text-zinc-500 hover:border-[#2563eb] hover:text-[#2563eb]">
                <Plus className="size-5" /> Add
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept={accept} multiple={!single} className="hidden" onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />
          <p className="text-xs text-zinc-500">
            {kind === "post" ? "Photos are turned into JPEG and trimmed to fit Instagram (4:5 to 1.91:1). " : ""}
            Videos: MP4 or MOV, up to 50 MB.
          </p>
        </section>

        {kind !== "story" && (
          <section className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold">Caption</h2>
            <textarea disabled={locked} className={cn(field, "min-h-36 resize-y")} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Write a caption..." />
            <p className={cn("text-right text-xs", caption.length > 2200 ? "text-red-600" : "text-zinc-500")}>{caption.length} / 2,200</p>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">When</h2>
          <input disabled={locked} type="datetime-local" className={cn(field, "w-64")} value={when} onChange={(e) => setWhen(e.target.value)} />
          <p className="text-xs text-zinc-500">Your time zone. TOKAA checks every minute and posts it on time.</p>
        </section>
      </div>

      <div className="flex flex-1 flex-col bg-[#f3f3f3]">
        <div className="flex flex-wrap items-center justify-end gap-3 px-8 pt-6">
          {msg?.error && <span className="mr-auto max-w-md text-sm text-red-600">{msg.error}</span>}
          {msg?.ok && <span className="mr-auto text-sm text-emerald-700">{msg.ok}</span>}
          {(initial || !locked) && (
            <button type="button" disabled={busy} onClick={remove} aria-label="Delete" title="Delete" className="flex size-10 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-600 hover:text-red-600">
              <Trash2 className="size-4" />
            </button>
          )}
          {!locked && (
            <>
              <button type="button" disabled={busy} onClick={() => save("draft")} className="rounded-lg border border-zinc-300 bg-white px-4 py-2 font-medium hover:bg-zinc-50">Save draft</button>
              <button type="button" disabled={busy} onClick={now} className="rounded-lg border border-zinc-300 bg-white px-4 py-2 font-medium hover:bg-zinc-50">Publish now</button>
              <button type="button" disabled={busy} onClick={() => save("scheduled")} className="rounded-lg bg-[#2563eb] px-5 py-2 font-medium text-white hover:bg-[#1d4ed8]">
                {pending ? "Saving..." : "Schedule"}
              </button>
            </>
          )}
        </div>
        <div className="flex flex-1 items-center justify-center overflow-y-auto py-6">
          <Preview kind={kind} media={media} caption={caption} account={account} />
        </div>
      </div>
    </div>
  );
}
