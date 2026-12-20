"use client";

import { useActionState, useState } from "react";
import { AtSign, Hand, MessageCircle, MessageSquareText, Reply } from "lucide-react";
import type { FormState } from "@/app/dashboard/actions";
import type { Trigger } from "@/lib/supabase/types";
import type { IgMedia } from "@/lib/meta/media";
import { PostPicker } from "@/components/dashboard/post-picker";
import { cn } from "@/lib/utils";

/* Styled after ManyChat's quick automation (see the compact editor). */

const TYPES = [
  { v: "comment_keyword", icon: MessageSquareText, title: "Comment on a post", sub: "Someone comments on a post or reel" },
  { v: "dm_keyword", icon: MessageCircle, title: "DM with a keyword", sub: "Someone sends you a DM with a word" },
  { v: "story_reply", icon: Reply, title: "Story reply", sub: "Someone replies to your story" },
  { v: "story_mention", icon: AtSign, title: "Story mention", sub: "Someone mentions you in their story" },
  { v: "welcome", icon: Hand, title: "First DM", sub: "Someone new DMs you for the first time" },
] as const;

const REPLIES = ["Thanks! Please see DMs.", "Sent you a message! Check it out!", "Nice! Check your DMs!"];
const field = "w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-[15px] text-zinc-900 outline-none focus:border-[#2563eb]";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold tracking-tight text-zinc-900">{title}</h2>
      {children}
    </section>
  );
}

function Block({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-xl bg-[#f3f3f3] p-4", className)}>{children}</div>;
}

function Radio({ checked, onSelect, label, children }: { checked: boolean; onSelect: () => void; label: string; children?: React.ReactNode }) {
  return (
    <Block>
      <button type="button" onClick={onSelect} className="flex w-full items-center gap-3 text-left text-[15px] text-zinc-800">
        <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", checked ? "border-[#2563eb]" : "border-zinc-300 bg-white")}>
          {checked && <span className="size-2.5 rounded-full bg-[#2563eb]" />}
        </span>
        {label}
      </button>
      {checked && children && <div className="mt-3">{children}</div>}
    </Block>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-[#2563eb]" : "bg-zinc-400")}>
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white transition-all", on ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

export function TriggerForm({
  trigger,
  defaultFlow,
  flows,
  media,
  mediaError,
  action,
}: {
  trigger: Trigger | null;
  defaultFlow?: string;
  media: IgMedia[];
  mediaError: string | null;
  flows: { id: string; name: string }[];
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });
  const [type, setType] = useState<string>(trigger?.type ?? "comment_keyword");
  const [keywords, setKeywords] = useState(trigger?.keywords.join(", ") ?? "");
  const [anyWord, setAnyWord] = useState(trigger ? trigger.keywords.length === 0 && trigger.type !== "dm_keyword" : false);
  const [match, setMatch] = useState(trigger?.match_type ?? "contains");
  const [replyOn, setReplyOn] = useState((trigger?.public_replies.length ?? 0) > 0);
  const [replies, setReplies] = useState<string[]>(trigger?.public_replies.length ? [...trigger.public_replies, "", "", ""].slice(0, 3) : [...REPLIES]);
  const [active, setActive] = useState(trigger?.is_active ?? true);

  const usesKeywords = type === "comment_keyword" || type === "dm_keyword" || type === "story_reply";
  const allowsAny = type !== "dm_keyword";
  const where = type === "comment_keyword" ? "comment" : type === "story_reply" ? "reply" : "message";

  return (
    <form action={formAction} className="flex max-w-3xl flex-col gap-10">
      {/* What the server action reads. */}
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="keywords" value={usesKeywords && !(allowsAny && anyWord) ? keywords : ""} />
      <input type="hidden" name="match_type" value={usesKeywords ? match : "contains"} />
      <input type="hidden" name="public_replies" value={type === "comment_keyword" && replyOn ? replies.map((r) => r.trim()).filter(Boolean).join("\n") : ""} />
      {active && <input type="hidden" name="is_active" value="on" />}

      <Section title="Name it">
        <input name="name" defaultValue={trigger?.name ?? ""} placeholder="For example: Guide giveaway" className={field} />
      </Section>

      <Section title="When this happens">
        <div className="grid gap-3 sm:grid-cols-2">
          {TYPES.map((t) => (
            <button
              key={t.v}
              type="button"
              onClick={() => setType(t.v)}
              className={cn("flex items-start gap-3 rounded-xl border-2 bg-[#f3f3f3] p-4 text-left transition-colors", type === t.v ? "border-[#2563eb] bg-white" : "border-transparent hover:border-zinc-300")}
            >
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", type === t.v ? "bg-[#2563eb] text-white" : "bg-white text-zinc-600")}>
                <t.icon className="size-[18px]" />
              </span>
              <span>
                <span className="block text-[15px] font-medium text-zinc-900">{t.title}</span>
                <span className="block text-sm text-zinc-500">{t.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </Section>

      {type === "comment_keyword" && (
        <Section title="On which post">
          <Block>
            <PostPicker name="post_id" media={media} mediaError={mediaError} defaultValue={trigger?.post_id ?? null} />
          </Block>
        </Section>
      )}

      {usesKeywords && (
        <Section title={`And this ${where} has`}>
          <Radio checked={!allowsAny || !anyWord} onSelect={() => setAnyWord(false)} label="a specific word or words">
            <input className={field} value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="Enter a word or multiple" />
            <p className="mt-2 text-sm text-zinc-500">Use commas to separate words. Capital letters don&apos;t matter.</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[15px] text-zinc-600">
              For example:
              {["Price", "Link", "Shop"].map((w) => (
                <button key={w} type="button" onClick={() => setKeywords(w)} className="rounded-full border border-[#bfd3fb] bg-[#e8f0fe] px-3 py-1 text-[#3b5bdb]">{w}</button>
              ))}
            </div>
            <div className="mt-4 flex w-fit rounded-full bg-[#e4e4e4] p-1 text-sm">
              {([["contains", "Contains the word"], ["exact", "Is exactly the word"]] as const).map(([v, l]) => (
                <button key={v} type="button" onClick={() => setMatch(v)} className={cn("rounded-full px-4 py-1.5", match === v ? "bg-white font-medium text-zinc-900 shadow-sm" : "text-zinc-600")}>{l}</button>
              ))}
            </div>
          </Radio>
          {allowsAny && <Radio checked={anyWord} onSelect={() => setAnyWord(true)} label="any word" />}
          {type === "comment_keyword" && (
            <Block>
              <div className="flex items-center justify-between gap-3 text-[15px] text-zinc-800">
                reply to their comments under the post
                <Toggle on={replyOn} onChange={setReplyOn} label="Reply under the post" />
              </div>
              {replyOn && (
                <div className="mt-3 flex flex-col gap-2.5">
                  {replies.map((r, i) => (
                    <input key={i} className={field} value={r} placeholder="Reply text" onChange={(e) => setReplies(replies.map((x, j) => (j === i ? e.target.value : x)))} />
                  ))}
                  <p className="text-sm text-zinc-500">One is picked at random for each comment. You can use {"{first_name}"} and {"{username}"}.</p>
                </div>
              )}
            </Block>
          )}
        </Section>
      )}

      <Section title="Then start this automation">
        <Block>
          <select name="flow_id" defaultValue={trigger?.flow_id ?? defaultFlow ?? ""} className={cn(field, "cursor-pointer")}>
            <option value="" disabled>Pick an automation</option>
            {flows.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </Block>
      </Section>

      <div className="flex items-center justify-between gap-4 border-t pt-6">
        <div className="flex items-center gap-3 text-[15px] text-zinc-800">
          <Toggle on={active} onChange={setActive} label="Trigger is on" />
          {active ? "On: it starts the automation" : "Off: saved but not running"}
        </div>
        <div className="flex items-center gap-4">
          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
          <button type="submit" disabled={pending} className="rounded-lg bg-[#2563eb] px-6 py-2.5 font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-60">
            {pending ? "Saving..." : "Save trigger"}
          </button>
        </div>
      </div>
    </form>
  );
}
