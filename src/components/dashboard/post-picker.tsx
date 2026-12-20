"use client";

/* eslint-disable @next/next/no-img-element -- Instagram CDN thumbnails */

import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { IgMedia } from "@/lib/meta/media";

export function mediaThumb(m: Pick<IgMedia, "media_type" | "media_url" | "thumbnail_url">): string | undefined {
  return m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url;
}

/** "Any post or reel" or one of the account's posts. Writes the choice to a hidden input. */
export function PostPicker({ name, media, mediaError, defaultValue }: { name: string; media: IgMedia[]; mediaError: string | null; defaultValue: string | null }) {
  const [value, setValue] = useState<string>(defaultValue ?? "");
  const [showAll, setShowAll] = useState(false);
  // A saved post that isn't in the latest posts still counts as chosen.
  const shown = showAll ? media : media.slice(0, 7);
  const tile = "relative overflow-hidden rounded-lg border-[3px]";
  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={value} />
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
        <button type="button" onClick={() => setValue("")} className={cn(tile, "flex aspect-[3/4] items-center justify-center bg-[#f3f3f3] p-2 text-center text-xs font-medium text-zinc-700", value === "" ? "border-[#2563eb]" : "border-transparent")}>
          Any post or reel
        </button>
        {shown.map((m) => {
          const src = mediaThumb(m);
          return (
            <button key={m.id} type="button" title={m.caption?.slice(0, 80)} onClick={() => setValue(m.id)} className={cn(tile, value === m.id ? "border-[#2563eb]" : "border-transparent")}>
              {src ? <img src={src} alt={m.caption?.slice(0, 60) ?? "Post"} className="aspect-[3/4] w-full object-cover" /> : <div className="aspect-[3/4] w-full bg-zinc-300" />}
              {value === m.id && (
                <span className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-[#2563eb] text-white"><Check className="size-3" /></span>
              )}
            </button>
          );
        })}
      </div>
      {media.length > 7 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="self-start text-sm text-[#2563eb]">{showAll ? "Show less" : `Show all ${media.length}`}</button>
      )}
      {mediaError && <p className="text-sm text-red-600">Couldn&apos;t load your posts ({mediaError}). You can still use any post or reel.</p>}
      {value && !media.some((m) => m.id === value) && <p className="text-sm text-zinc-500">Watching an older post (ID {value}).</p>}
    </div>
  );
}
