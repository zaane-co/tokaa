"use client";

import { useEffect, useRef, useState } from "react";
import {
  AtSign, CalendarDays, Clock, Hand, Heart, Link2, Mail, MessageCircle, MessageSquareText, Minus, Pause, Play, Plus, Reply, Send, Tag, UserPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Blurs and fades its children in the first time they scroll into view. */
export function Reveal({ children, className, delay = 0, as: Tag = "div" }: { children: React.ReactNode; className?: string; delay?: number; as?: "div" | "section" | "li" }) {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} className={cn("reveal", inView && "in", className)} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  );
}

/* Hero: a staircase of tiles; one lights up at a time and a label glides to it. */

const T = 80; // tile size
const COLS = 9;
const ROWS = 10;
const STEP = [
  { c: 0, r: 8, icon: MessageSquareText, title: "Comment for a link", sub: "Live · link sent to @ada.studio" },
  { c: 1, r: 7, icon: Send, title: "DM sent", sub: "Opened 4s after the comment" },
  { c: 2, r: 6, icon: UserPlus, title: "Follow to unlock", sub: "Checks the follow, then sends it" },
  { c: 3, r: 5, icon: Mail, title: "Collect emails", sub: "Saved to Contacts" },
  { c: 4, r: 5, icon: Heart, title: "Reply under the post", sub: "Thanks! Check your DMs" },
  { c: 5, r: 4, icon: CalendarDays, title: "Content scheduler", sub: "Reel queued · Fri 18:00" },
  { c: 6, r: 3, icon: AtSign, title: "Story mention", sub: "Thank-you DM sent" },
];

export function HeroTiles() {
  const [on, setOn] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setOn((i) => (i + 1) % STEP.length), 2400);
    return () => clearInterval(id);
  }, []);
  const tiles: { c: number; r: number }[] = [];
  // Column c shows from row (8 - c) down; the left columns are short, the right tall.
  for (let c = 0; c < COLS; c++) for (let r = Math.max(0, 8 - c - (c > 3 ? 1 : 0)); r < ROWS; r++) tiles.push({ c, r });
  const cur = STEP[on];
  return (
    <div className="pointer-events-none absolute right-0 bottom-0 hidden lg:block" style={{ width: COLS * T, height: ROWS * T }} aria-hidden="true">
      {tiles.map(({ c, r }) => {
        const s = STEP.find((x) => x.c === c && x.r === r);
        const Icon = s?.icon;
        return (
          <div key={`${c}-${r}`} className={cn("tile", s && STEP[on] === s && "on")} style={{ left: c * T, top: r * T, width: T + 1, height: T + 1 }}>
            {Icon && <Icon className="size-6" strokeWidth={1.8} />}
          </div>
        );
      })}
      <div className="float-card" style={{ left: cur.c * T + 24, top: cur.r * T + T + 10 }}>
        <p className="flex items-center gap-2 text-[14px] font-medium"><span className="size-1.5 rounded-full bg-white" />{cur.title}</p>
        <p className="mono pl-3.5 text-[12px] text-white/85">{cur.sub}</p>
      </div>
    </div>
  );
}

/* Demo: pick an automation, watch its steps run and the log fill in. */

type Demo = {
  key: string;
  label: string;
  icon: typeof MessageCircle;
  blocks: { icon: typeof MessageCircle; title: string; sub: string; tag: string }[];
  log: { t: string; text: string; s: string }[];
  dm: { title: string; text: string; button: string };
};

const DEMOS: Demo[] = [
  {
    key: "link",
    label: "Comment for a link",
    icon: MessageSquareText,
    blocks: [
      { icon: MessageSquareText, title: "When this happens", sub: "Comment contains LINK, on any post", tag: "START" },
      { icon: Reply, title: "Reply under the post", sub: "Thanks! Check your DMs", tag: "STEP" },
      { icon: Send, title: "Opening DM", sub: "Asks first, with a Send me the link button", tag: "STEP" },
      { icon: Link2, title: "DM with a link", sub: "Here you go, plus your link button", tag: "END" },
    ],
    log: [
      { t: "18:02:11", text: "Comment from @ada.studio: LINK", s: "matched" },
      { t: "18:02:12", text: "Replied under the post", s: "ok" },
      { t: "18:02:12", text: "Opening DM sent", s: "sent" },
      { t: "18:02:19", text: "@ada.studio tapped Send me the link", s: "tap" },
      { t: "18:02:19", text: "Link DM sent", s: "sent" },
    ],
    dm: { title: "DM to @ada.studio", text: "Alright, there you go! Here's the guide you asked for.", button: "Open the guide" },
  },
  {
    key: "follow",
    label: "Follow to unlock",
    icon: UserPlus,
    blocks: [
      { icon: MessageSquareText, title: "When this happens", sub: "Comment contains FREE, on any post", tag: "START" },
      { icon: UserPlus, title: "Follow gate", sub: "Follow me first, then tap the button", tag: "STEP" },
      { icon: Hand, title: "If not following yet", sub: "Asks again; every tap checks", tag: "BRANCH" },
      { icon: Link2, title: "DM with a link", sub: "Thanks for following! Here it is", tag: "END" },
    ],
    log: [
      { t: "09:14:40", text: "Comment from @tobi.makes: FREE", s: "matched" },
      { t: "09:14:41", text: "Follow gate sent", s: "sent" },
      { t: "09:14:52", text: "Tapped I've followed: not following yet", s: "retry" },
      { t: "09:15:20", text: "Tapped again: following", s: "ok" },
      { t: "09:15:20", text: "Link DM sent", s: "sent" },
    ],
    dm: { title: "DM to @tobi.makes", text: "Thanks for following, Tobi! Here's your free template.", button: "Get it" },
  },
  {
    key: "email",
    label: "Collect emails",
    icon: Mail,
    blocks: [
      { icon: MessageCircle, title: "When this happens", sub: "DM contains INFO", tag: "START" },
      { icon: Mail, title: "Ask a question", sub: "What's your email?", tag: "STEP" },
      { icon: Tag, title: "Add tag", sub: "lead", tag: "STEP" },
      { icon: Send, title: "Message", sub: "Thanks! Details are on the way", tag: "END" },
    ],
    log: [
      { t: "14:30:02", text: "DM from @kemi.co: INFO", s: "matched" },
      { t: "14:30:03", text: "Asked for their email", s: "sent" },
      { t: "14:31:10", text: "Got kemi@... saved to Contacts", s: "saved" },
      { t: "14:31:10", text: "Tagged lead", s: "ok" },
      { t: "14:31:11", text: "Thank-you sent", s: "sent" },
    ],
    dm: { title: "DM to @kemi.co", text: "Thanks Kemi! The details are on their way to your inbox.", button: "See the brochure" },
  },
];

export function DemoPanel() {
  const [d, setD] = useState(0);
  const [n, setN] = useState(0); // log lines shown
  const [paused, setPaused] = useState(false);
  const demo = DEMOS[d];
  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => {
      if (n < demo.log.length) setN(n + 1);
      else { setD((x) => (x + 1) % DEMOS.length); setN(0); }
    }, n === demo.log.length ? 3200 : 1100);
    return () => clearTimeout(id);
  }, [n, paused, demo.log.length]);
  const activeBlock = Math.min(demo.blocks.length - 1, Math.max(0, Math.ceil((n / demo.log.length) * demo.blocks.length) - 1));
  const color = (s: string) => (s === "retry" ? "text-amber-400" : s === "matched" || s === "tap" ? "text-[#ff4d73]" : "text-emerald-400");

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2a2a32] p-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-[#2a2a32] p-1">
          {DEMOS.map((x, i) => (
            <button key={x.key} type="button" onClick={() => { setD(i); setN(0); }} className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-[15px]", i === d ? "bg-[#1a1a20] text-white" : "text-[#9a9aa6] hover:text-white")}>
              <x.icon className="size-4" /> {x.label}
            </button>
          ))}
        </div>
        <span className="mono flex items-center gap-2 pr-2 text-[13px] text-[#9a9aa6]"><span className="size-2 rounded-full bg-emerald-400" /> Demo</span>
      </div>
      <div className="grid lg:grid-cols-2">
        <div className="flex flex-col gap-0 border-[#2a2a32] p-6 lg:border-r">
          <p className="mono mb-4 text-[13px] text-[#9a9aa6]">Steps</p>
          {demo.blocks.map((b, i) => (
            <div key={b.title} className="flex flex-col">
              {i > 0 && <span className="ml-[34px] h-3 w-px bg-[#2a2a32]" />}
              <div className={cn("stp flex items-center gap-4 p-3.5", i === activeBlock && n > 0 && "on")}>
                <span className="ic flex size-11 shrink-0 items-center justify-center rounded-lg"><b.icon className="size-5" /></span>
                <span className="flex-1">
                  <span className="block text-[16px]">{b.title}</span>
                  <span className="block text-[14px] text-[#9a9aa6]">{b.sub}</span>
                </span>
                <span className="mono rounded-md border border-[#2a2a32] px-2 py-1 text-[11px] text-[#9a9aa6]">{b.tag}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="flex min-h-[460px] flex-col p-6">
          <div className="mb-5 flex items-center justify-between">
            <p className="mono text-[13px] text-[#9a9aa6]">Activity · sample run</p>
            <button type="button" onClick={() => setPaused((p) => !p)} className="flex items-center gap-1.5 rounded-lg border border-[#2a2a32] px-3 py-1.5 text-sm hover:bg-[#121217]">
              {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />} {paused ? "Play" : "Pause"}
            </button>
          </div>
          <div className="mono flex flex-col gap-3 text-[13.5px]">
            {demo.log.slice(0, n).map((l, i) => (
              <div key={`${demo.key}-${i}`} className="log-line flex gap-4">
                <span className="text-[#9a9aa6]">{l.t}</span>
                <span className="flex-1">{l.text}</span>
                <span className={color(l.s)}>{l.s}</span>
              </div>
            ))}
          </div>
          <div className="mt-auto pt-6">
            {n === demo.log.length && (
              <div className="log-line rounded-xl border border-[#2a2a32] bg-[#0c0c10] p-4">
                <p className="flex items-center gap-2 text-[15px] font-medium"><MessageCircle className="size-4" /> {demo.dm.title}</p>
                <p className="mt-2 text-[15px] text-[#c9c9d1]">{demo.dm.text}</p>
                <span className="mt-3 inline-block rounded-lg bg-[#1a1a20] px-4 py-2 text-sm">{demo.dm.button}</span>
              </div>
            )}
            <p className="mono mt-4 flex justify-between text-[12px] text-[#6b6b76]">
              <span className={cn(n < demo.log.length && !paused && "pulse text-emerald-400")}>{paused ? "Paused" : n < demo.log.length ? "Running" : "Done"}</span>
              <span>Sample only. No messages are sent.</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Small animated pieces for the feature grid. */

const KINDS = ["Comment", "DM word", "Story reply", "Story mention", "First DM", "Message", "Buttons", "Follow gate", "Delay", "Add tag", "Ask a question"];
const KIND_ICONS = [MessageSquareText, MessageCircle, Reply, AtSign, Hand, Send, Link2, UserPlus, Clock, Tag, Mail];

export function KindChips() {
  const [on, setOn] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setOn((i) => (i + 1) % KINDS.length), 1300);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex flex-wrap gap-2">
      {KINDS.map((k, i) => {
        const Icon = KIND_ICONS[i];
        return (
          <span key={k} className={cn("chip flex items-center gap-2 px-3 py-2 text-[14px]", i === on && "on")}>
            <Icon className="size-4 text-[#ff4d73]" /> {k}
          </span>
        );
      })}
    </div>
  );
}

export function FollowCard() {
  const [followed, setFollowed] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setFollowed((f) => !f), 2600);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="rounded-xl border border-[#2a2a32] bg-[#0c0c10] p-4">
      <p className={cn("mono text-[13px]", followed ? "text-emerald-400" : "text-amber-400")}>{followed ? "Following · link sent" : "Not following yet"}</p>
      <p className="mt-1.5 text-[16px]">{followed ? "Thanks for following! Here it is." : "Follow me first, then tap the button below."}</p>
      <div className="mt-3 flex gap-2">
        <span className="rounded-lg bg-[#f00d46] px-3.5 py-1.5 text-sm font-medium">{followed ? "Get it" : "I've followed"}</span>
      </div>
    </div>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="overflow-hidden rounded-2xl border border-[#2a2a32]">
      {items.map((it, i) => (
        <div key={it.q} className={cn(i > 0 && "border-t border-[#2a2a32]")}>
          <button type="button" onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-[17px]">
            {it.q}
            {open === i ? <Minus className="size-4 shrink-0 text-[#ff4d73]" /> : <Plus className="size-4 shrink-0 text-[#9a9aa6]" />}
          </button>
          <div className={cn("grid transition-all duration-300", open === i ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
            <p className="overflow-hidden px-6 text-[15px] leading-relaxed text-[#9a9aa6]"><span className="block pb-5">{it.a}</span></p>
          </div>
        </div>
      ))}
    </div>
  );
}

