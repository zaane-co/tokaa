"use client";

/* eslint-disable @next/next/no-img-element -- Instagram CDN images, not worth next/image config */

import { useState, useTransition } from "react";
import { AtSign, ChevronLeft, Clock, Hand, Heart, Link2, MessageCircle, MessageSquareText, Phone as PhoneIcon, Plus, Reply, Send, Tag, Video, X } from "lucide-react";
import { saveCompact, type CompactInput } from "@/app/dashboard/actions";
import { cn } from "@/lib/utils";
import type { IgMedia } from "@/lib/meta/media";
import type { Trigger, TriggerType } from "@/lib/supabase/types";
import type { CanvasStep } from "./flow-canvas";
import { STEP_LABELS, StepFields, type Btn } from "./step-fields";

type Tab = "post" | "comments" | "dm";

/** The five things that can start an automation. */
export const START_TYPES: { v: TriggerType; icon: typeof MessageCircle; title: string; sub: string }[] = [
  { v: "comment_keyword", icon: MessageSquareText, title: "Comment on a post", sub: "Someone comments on a post or reel" },
  { v: "dm_keyword", icon: MessageCircle, title: "DM with a word", sub: "Someone sends you a DM with a word" },
  { v: "story_reply", icon: Reply, title: "Story reply", sub: "Someone replies to your story" },
  { v: "story_mention", icon: AtSign, title: "Story mention", sub: "Someone mentions you in their story" },
  { v: "welcome", icon: Hand, title: "First DM", sub: "Someone new DMs you for the first time" },
];
const usesWords = (t: TriggerType | null) => t === "comment_keyword" || t === "dm_keyword" || t === "story_reply";
export type Account = { username: string; picture: string | null };

const OPENING_TEXT = "Hey there! I'm so happy you're here, thanks so much for your interest 😊\n\nClick below and I'll send you the link in just a sec ✨";
const REPLIES = ["Thanks! Please see DMs.", "Sent you a message! Check it out!", "Nice! Check your DMs!"];

/**
 * The flow fits the compact form when it is [opening DM with one "next"
 * button]? followed by one DM with link buttons (or plain text).
 */
export function fitsCompact(steps: CanvasStep[]): boolean {
  if (steps.length === 0) return true;
  if (steps.length > 2) return false;
  const last = steps[steps.length - 1];
  const lastOk =
    (last.type === "buttons" && ((last.content.buttons as Btn[]) ?? []).every((b) => b.kind === "url")) ||
    (last.type === "message" && !((last.content.quick_replies as string[]) ?? []).length);
  if (steps.length === 1) return lastOk;
  const first = steps[0];
  const btns = (first.content.buttons as Btn[]) ?? [];
  return lastOk && first.type === "buttons" && btns.length === 1 && btns[0].kind === "next" && !first.content.image_url;
}

function initialState(name: string, steps: CanvasStep[], t: Trigger | null): CompactInput {
  const opening = steps.length === 2 ? steps[0] : null;
  const link = steps.length ? steps[steps.length - 1] : null;
  return {
    name,
    type: t?.type ?? null,
    triggerId: t?.id ?? null,
    postId: t?.post_id ?? null,
    keywords: t?.keywords ?? [],
    replyOn: (t?.public_replies.length ?? 0) > 0,
    replies: t?.public_replies.length ? [...t.public_replies, "", "", ""].slice(0, 3) : [...REPLIES],
    opening: {
      on: steps.length === 0 || !!opening,
      text: String(opening?.content.text ?? OPENING_TEXT),
      button: String(((opening?.content.buttons as Btn[]) ?? [])[0]?.title ?? "Send me the link"),
      stepId: opening?.id,
    },
    link: {
      text: String(link?.content.text ?? "Alright there you go"),
      buttons: ((link?.content.buttons as Btn[]) ?? []).filter((b) => b.kind === "url").map((b) => ({ title: b.title, url: (b as { url: string }).url })),
      stepId: link?.id,
    },
    live: t?.is_active ?? false,
  };
}

/** Everything the compact form holds, kept by the parent so switching views never loses it. */
export type Draft = CompactInput & { anyPost: boolean; anyWord: boolean; keywordText: string };

export function makeDraft(name: string, steps: CanvasStep[], t: Trigger | null): Draft {
  const base = initialState(name, steps, t);
  base.opening.stepId ??= crypto.randomUUID();
  base.link.stepId ??= crypto.randomUUID();
  return { ...base, anyPost: t ? !t.post_id : false, anyWord: t ? t.keywords.length === 0 && t.type !== "dm_keyword" : false, keywordText: base.keywords.join(", ") };
}

/** Refresh the message parts from (node-edited) steps, keeping the trigger parts. */
export function draftWithSteps(d: Draft, steps: CanvasStep[]): Draft {
  const fresh = makeDraft(d.name, steps, null);
  return { ...d, opening: steps.length ? fresh.opening : d.opening, link: steps.length ? fresh.link : d.link };
}

/** The steps the draft stands for, with stable ids (same shape saveCompact writes). */
export function draftSteps(d: Draft): CanvasStep[] {
  const out: CanvasStep[] = [];
  if (d.opening.on) {
    out.push({ id: d.opening.stepId!, type: "buttons", content: { text: d.opening.text, buttons: [{ kind: "next", title: d.opening.button }] }, pos: null });
  }
  const links = d.link.buttons.filter((b) => b.title.trim() || b.url.trim());
  out.push(
    links.length
      ? { id: d.link.stepId!, type: "buttons", content: { text: d.link.text, buttons: links.map((b) => ({ kind: "url", title: b.title, url: b.url })) }, pos: null }
      : { id: d.link.stepId!, type: "message", content: { text: d.link.text, quick_replies: [] }, pos: null },
  );
  return out;
}

/** Validates the draft and builds what saveCompact needs. */
export function draftPayload(d: Draft, name: string, live: boolean, triggerOnly = false): { error: string } | { input: CompactInput } {
  if (!d.type) return { error: "Pick what starts this automation." };
  if (d.type === "comment_keyword" && !d.anyPost && !d.postId) return { error: "Pick a post or reel, or choose any post or reel." };
  const anyWord = d.anyWord && d.type !== "dm_keyword";
  const keywords = !usesWords(d.type) || anyWord ? [] : d.keywordText.split(",").map((k) => k.trim()).filter(Boolean);
  if (usesWords(d.type) && !anyWord && keywords.length === 0) {
    return { error: d.type === "dm_keyword" ? "Add the word people send you." : "Add a word, or choose any word." };
  }
  if (!triggerOnly && d.link.buttons.some((b) => !/^https?:\/\/\S+\.\S+/.test(b.url.trim()))) return { error: "Each link needs a full web address, starting with https://" };
  const { anyPost, keywordText, ...rest } = d;
  void keywordText;
  return { input: { ...rest, name, postId: anyPost ? null : d.postId, keywords, live, triggerOnly } };
}

/* Small building blocks, styled after ManyChat's quick automation. */

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      {title && <h2 className="text-xl font-semibold tracking-tight text-zinc-900">{title}</h2>}
      {children}
    </section>
  );
}

function Block({ children, className, ...rest }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-xl bg-[#f3f3f3] p-4", className)} {...rest}>{children}</div>;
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

const field = "w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-[15px] text-zinc-900 outline-none focus:border-[#2563eb]";

function Thumb({ m, className }: { m: IgMedia; className?: string }) {
  const src = m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url;
  return src ? <img src={src} alt={m.caption?.slice(0, 60) ?? "Post"} className={cn("object-cover", className)} /> : <div className={cn("bg-zinc-300", className)} />;
}

/* Phone preview ------------------------------------------------------------ */

function Avatar({ account, size = 28 }: { account: Account; size?: number }) {
  return account.picture ? (
    <img src={account.picture} alt="" style={{ width: size, height: size }} className="rounded-full object-cover" />
  ) : (
    <span style={{ width: size, height: size }} className="rounded-full bg-[#2563eb]" />
  );
}

function Phone({ tab, s, post, account, steps }: { tab: Tab; s: CompactInput; post: IgMedia | null; account: Account; steps?: CanvasStep[] }) {
  const comment = s.keywords[0] || "Leaves a comment";
  const reply = s.replyOn ? s.replies.find((r) => r.trim()) : null;
  const linkBtns = s.link.buttons.filter((b) => b.title.trim());
  return (
    <div className="h-[640px] w-[320px] rounded-[48px] bg-[#1f2430] p-3 shadow-2xl">
      <div className="flex h-full flex-col overflow-hidden rounded-[38px] bg-[#111214] text-white">
        <div className="flex items-center justify-between px-7 pt-4 pb-2 text-xs font-semibold">
          <span>9:41</span>
          <span className="h-5 w-20 rounded-full bg-black" />
          <span className="tracking-tighter">●●● ▮</span>
        </div>

        {tab === "dm" ? (
          <>
            <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-2.5">
              <ChevronLeft className="size-5" />
              <Avatar account={account} size={30} />
              <span className="text-sm font-semibold">{account.username}</span>
              <Phone2 />
            </div>
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 py-4 text-[13px]">
              {s.type && s.type !== "comment_keyword" && (
                <span className="max-w-[230px] self-end rounded-2xl bg-[#7c4dff] px-3 py-2">
                  {s.type === "story_reply" && <span className="mb-1 block text-[11px] text-white/80">Replied to your story</span>}
                  {s.type === "story_mention" ? "Mentioned you in their story" : s.type === "welcome" ? "Hi! 👋" : s.keywords[0] || (s.type === "story_reply" ? "🔥" : "Hello")}
                </span>
              )}
              {steps ? <StepsChat steps={steps} account={account} /> : <>
              {s.opening.on && (
                <>
                  <Bot account={account}>
                    <p className="whitespace-pre-line">{s.opening.text}</p>
                    <span className="mt-2 block rounded-lg bg-[#2f3136] py-2 text-center">{s.opening.button || "Button"}</span>
                  </Bot>
                  <span className="self-end rounded-2xl bg-[#7c4dff] px-3 py-2">{s.opening.button || "Button"}</span>
                </>
              )}
              <Bot account={account}>
                <p className="whitespace-pre-line">{s.link.text}</p>
                {linkBtns.map((b, i) => (
                  <span key={i} className="mt-2 block rounded-lg bg-[#2f3136] px-6 py-2 text-center">{b.title}</span>
                ))}
              </Bot>
              </>}
            </div>
            <div className="m-3 flex items-center gap-2 rounded-full bg-[#1c1d20] px-3 py-2 text-[13px] text-zinc-500">
              <span className="size-6 rounded-full bg-[#2563eb]" /> Message...
            </div>
          </>
        ) : (
          <>
            <div className="relative px-4 py-2 text-center">
              <ChevronLeft className="absolute top-3 left-3 size-5" />
              <p className="text-[11px] text-zinc-400 uppercase">{account.username}</p>
              <p className="text-sm font-semibold">Posts</p>
            </div>
            <div className="flex items-center gap-2 px-3 py-2">
              <Avatar account={account} />
              <span className="text-[13px] font-medium">{account.username}</span>
            </div>
            <div className="relative">
              {post ? <Thumb m={post} className="aspect-square w-full" /> : <div className="flex aspect-square w-full items-center justify-center bg-[#2a2c31] text-sm text-zinc-400">Any post or reel</div>}
              {tab === "comments" && (
                <div className="absolute inset-x-0 top-10 h-[420px] rounded-t-2xl bg-[#1c1d20] px-3 pt-2">
                  <span className="mx-auto block h-1 w-10 rounded-full bg-zinc-600" />
                  <p className="mt-2 border-b border-white/10 pb-2 text-center text-sm font-semibold">Comments</p>
                  <div className="mt-3 flex gap-2.5 text-[12px]">
                    <span className="size-7 shrink-0 rounded-full bg-zinc-500" />
                    <div className="flex-1">
                      <p>Username <span className="text-zinc-500">Now</span></p>
                      <p>{comment}</p>
                      <p className="text-zinc-500">Reply</p>
                    </div>
                    <Heart className="size-3.5 text-zinc-500" />
                  </div>
                  {reply && (
                    <div className="mt-3 ml-9 flex gap-2.5 text-[12px]">
                      <Avatar account={account} size={22} />
                      <div className="flex-1">
                        <p>{account.username} <span className="text-zinc-500">Now</span></p>
                        <p>{reply}</p>
                        <p className="text-zinc-500">Reply</p>
                      </div>
                      <Heart className="size-3.5 text-zinc-500" />
                    </div>
                  )}
                </div>
              )}
            </div>
            {tab === "post" && (
              <div className="px-3 py-2 text-[12px]">
                <div className="mb-1.5 flex gap-3">
                  <Heart className="size-5" /> <MessageCircle className="size-5" /> <Send className="size-5" />
                </div>
                <p className="line-clamp-4"><span className="font-semibold">{account.username}</span> {post?.caption ?? ""}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** The whole conversation a longer automation sends, step by step. */
function StepsChat({ steps, account }: { steps: CanvasStep[]; account: Account }) {
  const note = (icon: React.ReactNode, text: string, key: string) => (
    <span key={key} className="flex items-center gap-1.5 self-center rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-zinc-300">{icon}{text}</span>
  );
  const btn = (t: string, i: number) => <span key={i} className="mt-2 block rounded-lg bg-[#2f3136] px-6 py-2 text-center">{t || "Button"}</span>;
  return (
    <>
      {steps.map((st) => {
        const c = st.content as Record<string, unknown>;
        const text = String(c.text ?? "");
        switch (st.type) {
          case "message":
            return (
              <div key={st.id} className="flex flex-col gap-2">
                <Bot account={account}><p className="whitespace-pre-line">{text}</p></Bot>
                {!!((c.quick_replies as string[]) ?? []).length && (
                  <div className="ml-7 flex flex-wrap gap-1.5">{(c.quick_replies as string[]).map((q, i) => <span key={i} className="rounded-full border border-white/30 px-2.5 py-1 text-[12px]">{q}</span>)}</div>
                )}
              </div>
            );
          case "buttons":
            return <Bot key={st.id} account={account}><p className="whitespace-pre-line">{text}</p>{((c.buttons as Btn[]) ?? []).map((b, i) => btn(b.title, i))}</Bot>;
          case "follow_gate": {
            const b = String(c.button_title ?? "I've followed");
            return (
              <div key={st.id} className="flex flex-col gap-3">
                <Bot account={account}><p className="whitespace-pre-line">{text}</p>{btn(b, 0)}</Bot>
                <span className="self-end rounded-2xl bg-[#7c4dff] px-3 py-2">{b}</span>
                <span className="self-center text-[11px] font-medium text-[#ff5c85]">If not following yet</span>
                <Bot account={account}><p className="whitespace-pre-line">{String(c.not_following_text ?? "")}</p>{btn(b, 0)}</Bot>
                <span className="self-center text-[11px] font-medium text-emerald-400">Once they follow</span>
              </div>
            );
          }
          case "delay":
            return note(<Clock className="size-3" />, `Waits ${c.minutes ?? 10} min`, st.id);
          case "add_tag":
            return note(<Tag className="size-3" />, `Tagged ${String(c.tag || "...")}`, st.id);
          case "capture_input":
            return <Bot key={st.id} account={account}><p className="whitespace-pre-line">{String(c.prompt ?? "")}</p></Bot>;
        }
      })}
    </>
  );
}

function Phone2() {
  return (
    <span className="ml-auto flex gap-3">
      <PhoneIcon className="size-4" />
      <Video className="size-4" />
    </span>
  );
}

function Bot({ account, children }: { account: Account; children: React.ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <Avatar account={account} size={22} />
      <div className="max-w-[230px] rounded-2xl bg-[#26272b] px-3 py-2">{children}</div>
    </div>
  );
}

/* Editor ------------------------------------------------------------------- */

export function CompactEditor({
  flowId,
  name,
  draft: s,
  setDraft,
  media,
  mediaError,
  account,
  onSaved,
  triggerOnly = false,
  beforeSave,
  steps,
  onStepChange,
}: {
  flowId: string;
  name: string;
  draft: Draft;
  setDraft: (fn: (d: Draft) => Draft) => void;
  media: IgMedia[];
  mediaError: string | null;
  account: Account;
  onSaved: (d: Draft) => void;
  /** Only the "When this happens" part; the replies live in Node. */
  triggerOnly?: boolean;
  /** Runs first (saves the Node steps); false stops the save. */
  beforeSave?: () => Promise<boolean>;
  /** With triggerOnly: every step, edited in place. */
  steps?: CanvasStep[];
  onStepChange?: (id: string, patch: Record<string, unknown>) => void;
}) {
  const { anyPost, anyWord, keywordText } = s;
  const [showAll, setShowAll] = useState(false);
  const [tab, setTab] = useState<Tab>("post");
  const [modal, setModal] = useState<{ index: number | null; title: string; url: string } | null>(null);
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (patch: Partial<Draft>) => {
    setDraft((p) => ({ ...p, ...patch }));
    setMsg(null);
  };

  const post = anyPost ? null : media.find((m) => m.id === s.postId) ?? null;
  const isComment = s.type === "comment_keyword";
  const shownTab: Tab = isComment ? tab : "dm";
  const where = s.type === "story_reply" ? "reply" : s.type === "dm_keyword" ? "message" : "comment";
  const shown = showAll ? media : media.slice(0, 4);

  const save = (live: boolean) => {
    const built = draftPayload(s, name, live, triggerOnly);
    if ("error" in built) return setMsg({ error: built.error });
    start(async () => {
      if (beforeSave && !(await beforeSave())) return;
      const res = await saveCompact(flowId, built.input);
      if (res.error) return setMsg({ error: res.error });
      const next = { ...s, live, triggerId: res.triggerId ?? s.triggerId };
      setDraft(() => next);
      setMsg({ ok: live ? "Live. It's running from now on." : "Saved." });
      onSaved(next);
    });
  };

  return (
    <div className="flex h-[calc(100vh-210px)] min-h-[640px] overflow-hidden rounded-2xl border bg-white">
      <div className={cn("flex shrink-0 flex-col gap-10 overflow-y-auto px-9 py-8", "w-[520px] border-r")}>
        <Section title="When this happens">
          <div className="grid grid-cols-1 gap-2.5">
            {START_TYPES.map((t) => (
              <button
                key={t.v}
                type="button"
                onClick={() => { set({ type: t.v }); setTab(t.v === "comment_keyword" ? "post" : "dm"); }}
                className={cn("flex items-center gap-3 rounded-xl border-2 p-3.5 text-left transition-colors", s.type === t.v ? "border-[#2563eb] bg-white" : "border-transparent bg-[#f3f3f3] hover:border-zinc-300")}
              >
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", s.type === t.v ? "bg-[#2563eb] text-white" : "bg-white text-zinc-600")}>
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

        {!s.type && <p className="-mt-4 text-[15px] text-zinc-500">Pick one to continue.</p>}

        {isComment && (
        <div onFocus={() => setTab("post")} onClick={() => setTab("post")}>
          <Section title="On which post">
            <Radio checked={!anyPost} onSelect={() => { setTab("post"); set({ anyPost: false, ...(!s.postId && media[0] ? { postId: media[0].id } : {}) }); }} label="a specific post or reel">
              {mediaError ? (
                <p className="text-sm text-red-600">Couldn&apos;t load your posts ({mediaError}).</p>
              ) : media.length === 0 ? (
                <p className="text-sm text-zinc-500">No posts on this account yet.</p>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-1.5">
                    {shown.map((m) => (
                      <button key={m.id} type="button" onClick={() => set({ postId: m.id })} className={cn("overflow-hidden rounded-lg border-[3px]", s.postId === m.id ? "border-[#2563eb]" : "border-transparent")}>
                        <Thumb m={m} className="aspect-[3/4] w-full" />
                      </button>
                    ))}
                  </div>
                  {media.length > 4 && (
                    <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-3 ml-1 text-[15px] text-[#2563eb]">
                      {showAll ? "Show less" : "Show All"}
                    </button>
                  )}
                </>
              )}
            </Radio>
            <Radio checked={anyPost} onSelect={() => set({ anyPost: true })} label="any post or reel" />
          </Section>
        </div>
        )}

        {usesWords(s.type) && (
        <div onFocus={() => setTab("comments")} onClick={() => setTab("comments")}>
          <Section title={`And this ${where} has`}>
            <Radio checked={!anyWord || s.type === "dm_keyword"} onSelect={() => set({ anyWord: false })} label="a specific word or words">
              <input
                className={field}
                placeholder="Enter a word or multiple"
                value={keywordText}
                onChange={(e) => {
                  set({ keywordText: e.target.value, keywords: e.target.value.split(",").map((k) => k.trim()).filter(Boolean) });
                }}
              />
              <p className="mt-2 text-sm text-zinc-500">Use commas to separate words</p>
              <div className="mt-2 flex items-center gap-2 text-[15px] text-zinc-600">
                For example:
                {["Price", "Link", "Shop"].map((w) => (
                  <button key={w} type="button" onClick={() => set({ keywordText: w, keywords: [w] })} className="rounded-full border border-[#bfd3fb] bg-[#e8f0fe] px-3 py-1 text-[#3b5bdb]">
                    {w}
                  </button>
                ))}
              </div>
            </Radio>
            {s.type !== "dm_keyword" && <Radio checked={anyWord} onSelect={() => set({ anyWord: true })} label="any word" />}
            {isComment && (
            <Block>
              <div className="flex items-center justify-between gap-3 text-[15px] text-zinc-800">
                reply to their comments under the post
                <Toggle on={s.replyOn} onChange={(v) => set({ replyOn: v })} label="Reply under the post" />
              </div>
              {s.replyOn && (
                <div className="mt-3 flex flex-col gap-2.5">
                  {s.replies.map((r, i) => (
                    <input key={i} className={field} value={r} placeholder="Reply text" onChange={(e) => set({ replies: s.replies.map((x, j) => (j === i ? e.target.value : x)) })} />
                  ))}
                  <p className="text-sm text-zinc-500">One of these is picked at random for each comment.</p>
                </div>
              )}
            </Block>
            )}
          </Section>
        </div>
        )}

        {s.type && triggerOnly && steps && (
          <div onFocus={() => setTab("dm")} onClick={() => setTab("dm")}>
            <Section title="They will get">
              {steps.map((st, i) => (
                <Block key={st.id}>
                  <p className="mb-3 text-[15px] font-medium text-zinc-800">{i === 0 ? "" : "Then "}{i + 1}. {STEP_LABELS[st.type]}</p>
                  <StepFields step={st} onChange={(p) => { onStepChange?.(st.id, p); setMsg(null); }} />
                </Block>
              ))}
              <p className="text-sm text-zinc-500">To add, remove or reorder steps, switch to Node.</p>
            </Section>
          </div>
        )}

        {s.type && !triggerOnly && (

        <div onFocus={() => setTab("dm")} onClick={() => setTab("dm")} className={cn("flex flex-col", s.opening.on ? "gap-10" : "gap-3")}>
          <Section title="They will get">
            <Block>
              <div className="flex items-center justify-between text-[15px] text-zinc-800">
                an opening DM
                <Toggle on={s.opening.on} onChange={(v) => set({ opening: { ...s.opening, on: v } })} label="Send an opening DM" />
              </div>
              {s.opening.on && (
                <div className="mt-3 flex flex-col gap-2.5">
                  <textarea rows={6} maxLength={640} className={cn(field, "resize-none")} value={s.opening.text} onChange={(e) => set({ opening: { ...s.opening, text: e.target.value } })} />
                  <span className="-mt-1.5 self-end text-sm text-zinc-500">{640 - s.opening.text.length}</span>
                  <input maxLength={20} className={field} value={s.opening.button} onChange={(e) => set({ opening: { ...s.opening, button: e.target.value } })} />
                  <p className="text-sm text-zinc-500">Asking first is polite, and their tap opens messaging beyond the first reply.</p>
                </div>
              )}
            </Block>
          </Section>

          <Section title={s.opening.on ? "And then, they will get" : undefined}>
            <Block>
              <p className="text-[15px] text-zinc-800">a DM with a link</p>
              <div className="mt-3 flex flex-col gap-2.5">
                <textarea rows={4} maxLength={640} className={cn(field, "resize-none")} value={s.link.text} onChange={(e) => set({ link: { ...s.link, text: e.target.value } })} />
                <span className="-mt-1.5 self-end text-sm text-zinc-500">{640 - s.link.text.length}</span>
                {s.link.buttons.map((b, i) => (
                  <div key={i} className={cn(field, "flex items-center justify-between")}>
                    <button type="button" className="flex-1 text-left" onClick={() => setModal({ index: i, ...b })}>{b.title}</button>
                    <Link2 className="size-5 text-[#2563eb]" />
                    <button type="button" aria-label="Remove link" className="ml-2 text-zinc-400 hover:text-zinc-700" onClick={() => set({ link: { ...s.link, buttons: s.link.buttons.filter((_, j) => j !== i) } })}>
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
                {s.link.buttons.length < 3 && (
                  <button type="button" onClick={() => setModal({ index: null, title: "", url: "" })} className={cn(field, "flex items-center justify-center gap-2 font-medium hover:bg-zinc-50")}>
                    <Plus className="size-4" /> Add A Link
                  </button>
                )}
              </div>
            </Block>
          </Section>
        </div>
        )}
      </div>

      <div className="relative flex flex-1 flex-col bg-[#f3f3f3]">
        <div className="flex items-center justify-between px-8 pt-6">
          <span className="text-zinc-500">Preview</span>
          <div className="flex items-center gap-3">
            {msg?.error && <span className="max-w-sm text-sm text-red-600">{msg.error}</span>}
            {msg?.ok && !pending && <span data-saved className="text-sm text-emerald-700">{msg.ok}</span>}
            {s.live ? (
              <>
                <span className="rounded-md bg-[#F00D46] px-2 py-0.5 text-xs font-semibold text-white">LIVE</span>
                <button type="button" disabled={pending} onClick={() => save(false)} className="rounded-lg border border-zinc-300 bg-white px-4 py-2 font-medium hover:bg-zinc-50">Pause</button>
                <button type="button" disabled={pending} onClick={() => save(true)} className="rounded-lg bg-[#2563eb] px-5 py-2 font-medium text-white hover:bg-[#1d4ed8]">{pending ? "Saving..." : "Save"}</button>
              </>
            ) : (
              <>
                <button type="button" disabled={pending} onClick={() => save(false)} className="rounded-lg border border-zinc-300 bg-white px-4 py-2 font-medium hover:bg-zinc-50">Save draft</button>
                <button type="button" disabled={pending} onClick={() => save(true)} className="rounded-lg bg-[#2563eb] px-5 py-2 font-medium text-white hover:bg-[#1d4ed8]">{pending ? "Saving..." : "Go Live"}</button>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-5 overflow-y-auto py-6">
          <Phone tab={shownTab} s={s} post={post} account={account} steps={triggerOnly ? steps : undefined} />
          {isComment && (
          <div className="flex rounded-full bg-[#e4e4e4] p-1 text-sm">
            {(["post", "comments", "dm"] as Tab[]).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={cn("rounded-full px-4 py-1.5", tab === t ? "bg-white font-medium text-zinc-900 shadow-sm" : "text-zinc-600")}>
                {t === "post" ? "Post" : t === "comments" ? "Comments" : "DM"}
              </button>
            ))}
          </div>
          )}
        </div>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-16" onClick={() => setModal(null)}>
          <div className="w-[560px] rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative border-b px-6 py-4 text-center text-xl font-semibold">
              Add a link
              <button type="button" aria-label="Close" onClick={() => setModal(null)} className="absolute top-4 right-5 text-zinc-500 hover:text-zinc-900"><X className="size-5" /></button>
            </div>
            <div className="flex flex-col gap-2 px-6 py-4">
              <label className="text-sm text-zinc-700" htmlFor="link-title">Button label</label>
              <input id="link-title" autoFocus maxLength={20} className={field} value={modal.title} onChange={(e) => setModal({ ...modal, title: e.target.value })} />
              <label className="mt-2 text-sm text-zinc-700" htmlFor="link-url">Link</label>
              <input id="link-url" className={field} placeholder="Add a link" value={modal.url} onChange={(e) => setModal({ ...modal, url: e.target.value })} />
            </div>
            <div className="flex justify-between border-t px-6 py-4">
              <button type="button" onClick={() => setModal(null)} className="rounded-lg border border-zinc-300 px-4 py-2 font-medium hover:bg-zinc-50">Cancel</button>
              <button
                type="button"
                disabled={!modal.title.trim() || !modal.url.trim()}
                onClick={() => {
                  const b = { title: modal.title.trim(), url: modal.url.trim() };
                  const buttons = modal.index === null ? [...s.link.buttons, b] : s.link.buttons.map((x, j) => (j === modal.index ? b : x));
                  set({ link: { ...s.link, buttons } });
                  setModal(null);
                  setTab("dm");
                }}
                className="rounded-lg bg-[#2563eb] px-5 py-2 font-medium text-white disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
