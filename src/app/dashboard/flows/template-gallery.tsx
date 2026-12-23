"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { AtSign, CalendarCheck, Gift, Hand, Link2, Loader2, Lock, Mail, MessageCircleReply, Tag } from "lucide-react";
import { startFromTemplate } from "@/app/dashboard/actions";
import type { TemplateCategory, TemplateMeta } from "@/lib/flows/library";

const ICONS = { link: Link2, tag: Tag, wave: Hand, reply: MessageCircleReply, mention: AtSign, lock: Lock, gift: Gift, calendar: CalendarCheck, mail: Mail };
const CATEGORIES: ("All" | TemplateCategory)[] = ["All", "Grow", "Sell", "Engage"];

export function TemplateGallery({ templates, inUse }: { templates: TemplateMeta[]; inUse: Record<string, number> }) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const shown = category === "All" ? templates : templates.filter((t) => t.category === category);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={c === category ? "rounded-full bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white" : "rounded-full border bg-white px-4 py-1.5 text-sm text-zinc-600 hover:border-zinc-300"}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((t) => (
          <form key={t.key} action={startFromTemplate.bind(null, t.key)}>
            <Card t={t} used={inUse[t.key] ?? 0} />
          </form>
        ))}
      </div>
    </div>
  );
}

/** The whole card is the submit button: it creates the automation and opens it in the editor. */
function Card({ t, used }: { t: TemplateMeta; used: number }) {
  const { pending } = useFormStatus();
  const Icon = ICONS[t.icon];
  return (
    <button
      type="submit"
      disabled={pending}
      className="group flex h-full w-full flex-col gap-3 rounded-2xl border bg-white p-5 text-left transition-colors hover:border-zinc-300 hover:bg-[#fafafa] disabled:opacity-70"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-[#F00D46] text-white">
          <Icon className="size-5" />
        </span>
        {used > 0 && <span className="rounded-md bg-zinc-900 px-2 py-0.5 text-xs font-semibold text-white">In use{used > 1 ? ` x${used}` : ""}</span>}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-base font-semibold">{t.name}</span>
        <span className="text-sm text-zinc-500">{t.summary}</span>
      </div>
      <div className="mt-auto flex items-center justify-between pt-1 text-xs text-zinc-500">
        <span>{t.starts}</span>
        <span className="flex items-center gap-1 font-medium text-zinc-900 group-hover:underline">
          {pending && <Loader2 className="size-3.5 animate-spin" />}
          {pending ? "Opening..." : "Use this"}
        </span>
      </div>
    </button>
  );
}
