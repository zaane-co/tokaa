"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AtSign, CalendarCheck, Gift, Hand, Link2, Lock, Mail, MessageCircleReply, Tag, X } from "lucide-react";
import { createFromTemplate } from "@/app/dashboard/actions";
import type { TemplateCategory, TemplateMeta } from "@/lib/flows/library";

const ICONS = { link: Link2, tag: Tag, wave: Hand, reply: MessageCircleReply, mention: AtSign, lock: Lock, gift: Gift, calendar: CalendarCheck, mail: Mail };
const CATEGORIES: ("All" | TemplateCategory)[] = ["All", "Grow", "Sell", "Engage"];

export function TemplateGallery({ templates, inUse }: { templates: TemplateMeta[]; inUse: Record<string, number> }) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [open, setOpen] = useState<TemplateMeta | null>(null);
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
        {shown.map((t) => {
          const Icon = ICONS[t.icon];
          const used = inUse[t.key] ?? 0;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setOpen(t)}
              className="group flex flex-col gap-3 rounded-2xl border bg-white p-5 text-left transition-colors hover:border-zinc-300 hover:bg-[#fafafa]"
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
                <span className="font-medium text-zinc-900 group-hover:underline">Set up</span>
              </div>
            </button>
          );
        })}
      </div>

      {open && <SetupDialog key={open.key} template={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function SetupDialog({ template, onClose }: { template: TemplateMeta; onClose: () => void }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(template.fields.map((f) => [f.key, f.value])));
  const [live, setLive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const Icon = ICONS[template.icon];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await createFromTemplate(template.key, values, live);
      if (res.error) return setError(res.error);
      onClose();
      router.push("/dashboard/flows");
      router.refresh();
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-start gap-3 border-b p-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F00D46] text-white">
            <Icon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-lg font-semibold">{template.name}</span>
            <span className="text-sm text-zinc-500">{template.summary}</span>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto p-5">
          {template.fields.map((f) => (
            <label key={f.key} className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">{f.label}</span>
              {f.kind === "textarea" ? (
                <textarea
                  value={values[f.key]}
                  maxLength={f.max}
                  onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  className="min-h-20 rounded-lg border px-3 py-2 outline-none focus:border-zinc-400"
                />
              ) : (
                <input
                  type={f.kind === "url" ? "url" : "text"}
                  value={values[f.key]}
                  maxLength={f.max}
                  placeholder={f.kind === "url" ? "https://" : undefined}
                  onChange={(e) => setValues({ ...values, [f.key]: f.kind === "keyword" ? e.target.value.toUpperCase() : e.target.value })}
                  className="h-10 rounded-lg border px-3 outline-none focus:border-zinc-400"
                />
              )}
              {f.hint && <span className="text-xs text-zinc-500">{f.hint}</span>}
            </label>
          ))}
          <p className="text-xs text-zinc-500">
            {"{first_name}"} is replaced with the person&apos;s first name.
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t p-5">
          {error && <p className="rounded-lg bg-red-600 px-3 py-2 text-sm text-white">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} className="size-4 accent-[#F00D46]" />
              Turn it on now
            </label>
            <button type="submit" disabled={pending} className="rounded-lg bg-[#F00D46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#d40b3d] disabled:opacity-60">
              {pending ? "Setting up..." : live ? "Turn on" : "Save as off"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
