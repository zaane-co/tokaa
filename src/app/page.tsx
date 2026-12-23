import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, AtSign, CalendarDays, ChevronRight, Hand, Link2, Mail, MessageSquareText, Reply, Tag, UserPlus } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand";
import { currentUser } from "@/lib/supabase/server";
import { templateCatalog } from "@/lib/flows/library";
import { DemoPanel, Faq, FollowCard, HeroTiles, KindChips, Reveal } from "./_landing/parts";
import "./_landing/landing.css";

export const metadata = {
  title: "TOKAA · Turn Instagram comments into DMs",
  description: "Someone comments a word, TOKAA sends the DM. Ready-made Instagram automations, a follow gate and a content scheduler.",
};

const TEMPLATE_ICONS: Record<string, typeof MessageSquareText> = {
  "comment-link": MessageSquareText,
  "price-list": Tag,
  "book-call": CalendarDays,
  "follow-unlock": UserPlus,
  "collect-emails": Mail,
  giveaway: Link2,
  welcome: Hand,
  "story-reply": Reply,
  "story-mention": AtSign,
};

const FAQ = [
  { q: "Is this allowed by Instagram?", a: "Yes. TOKAA uses Instagram's official Messaging API through Meta. Replies go out only after someone comments, DMs you or mentions you, which is what Instagram allows." },
  { q: "Do I need a business account?", a: "You need an Instagram professional account (Business or Creator) connected to a Facebook Page. Connecting takes about a minute." },
  { q: "What happens if they don't follow me?", a: "With Follow to unlock, TOKAA asks them to follow first. Each time they tap I've followed it checks again, and the link goes out once they follow." },
  { q: "Can I write my own messages?", a: "Yes. Every ready-made automation opens in the editor, where you can change the words, buttons and links, or build your own step by step in Node view." },
  { q: "Can I schedule posts too?", a: "Yes. The content scheduler publishes posts, reels and stories to Instagram at the time you pick, with a calendar to see your week." },
];

function Head({ eyebrow, title, intro }: { eyebrow: string; title: React.ReactNode; intro: string }) {
  return (
    <Reveal className="mb-14 grid items-end gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div>
        <p className="eyebrow mb-5">{eyebrow}</p>
        <h2 className="text-[clamp(36px,4vw,54px)] leading-[1.04] font-medium tracking-[-0.035em] [text-wrap:balance]">{title}</h2>
      </div>
      <p className="max-w-[460px] text-[19px] leading-relaxed text-[#9a9aa6] lg:justify-self-end">{intro}</p>
    </Reveal>
  );
}

export default async function Home() {
  if (await currentUser()) redirect("/dashboard");

  return (
    <div className="lp min-h-screen">
      {/* Header */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-[#1c1c22] bg-[#050507]/70 backdrop-blur-xl">
        <div className="wrap flex h-[72px] items-center justify-between">
          <Link href="/" aria-label="TOKAA home"><Logo dark className="[&_svg]:h-6 [&>span]:text-[19px]" /></Link>
          <nav className="hidden items-center gap-8 text-[15px] text-[#c9c9d1] md:flex">
            <a href="#demo" className="hover:text-white">How it works</a>
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#templates" className="hover:text-white">Automations</a>
            <a href="#faq" className="hover:text-white">Questions</a>
            <Link href="/login" className="hover:text-white">Log in</Link>
          </nav>
          <Link href="/login" className="btn btn-red !h-10 !px-5">Start free</Link>
        </div>
      </header>

      {/* Hero */}
      <section className="hero-glow relative flex min-h-[100vh] items-center overflow-hidden border-b border-[#1c1c22] pt-[72px]">
        <span className="beam" style={{ left: "62%" }} />
        <span className="beam" style={{ left: "69%", animationDelay: "2s" }} />
        <HeroTiles />
        <div className="wrap relative z-10 py-24">
          <Reveal>
            <a href="#features" className="inline-flex items-center gap-2.5 rounded-xl border border-[#2a2a32] bg-[#050507]/60 p-1 pr-3 text-[15px]">
              <span className="rounded-lg bg-[#f00d46] px-3 py-1 text-[14px]">New</span>
              Content scheduler is live <ChevronRight className="size-4 text-[#9a9aa6]" />
            </a>
          </Reveal>
          <Reveal delay={120}>
            <h1 className="mt-8 max-w-[640px] text-[clamp(48px,6vw,84px)] leading-[0.98] font-medium tracking-[-0.045em]">Comments in. DMs out.</h1>
          </Reveal>
          <Reveal delay={240}>
            <p className="mt-7 max-w-[470px] text-[20px] leading-relaxed text-[#c9c9d1]">
              Someone comments a word on your post, TOKAA sends them the link in their DMs. Ready-made Instagram automations you switch on in a minute.
            </p>
          </Reveal>
          <Reveal delay={360} className="mt-10 flex flex-wrap gap-3">
            <Link href="/login" className="btn btn-red">Start for free</Link>
            <a href="#demo" className="btn btn-ghost">See it work</a>
          </Reveal>
          <Reveal delay={480}>
            <p className="mt-5 text-[15px] text-[#9a9aa6]">Connect your Instagram account. No card needed.</p>
          </Reveal>
        </div>
      </section>

      {/* Demo */}
      <section id="demo" className="scroll-mt-16 border-b border-[#1c1c22] py-32">
        <div className="wrap">
          <Head
            eyebrow="How it works"
            title={"Pick a trigger. Write the DM. TOKAA does the rest."}
            intro="Choose what starts it, like a comment with a word. Add the messages they get. Then watch each step in the Activity log."
          />
          <Reveal><DemoPanel /></Reveal>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-16 border-b border-[#1c1c22] py-32">
        <div className="wrap">
          <Head
            eyebrow="Why TOKAA"
            title={"Everything a DM funnel needs. Nothing it doesn't."}
            intro="TOKAA answers every comment in seconds, day or night, so no lead waits and no follower gets missed."
          />
          <Reveal className="grid overflow-hidden rounded-2xl border border-[#2a2a32] lg:grid-cols-3">
            <div className="cell flex flex-col justify-between gap-10 border-b p-8 lg:col-span-2 lg:border-r">
              <KindChips />
              <div>
                <h3 className="text-[22px] font-medium">Steps, not code</h3>
                <p className="mt-2 max-w-[520px] text-[16px] text-[#9a9aa6]">Five triggers and six step types. Stack them in Compact or Node view, in any order.</p>
              </div>
            </div>
            <div className="cell flex flex-col justify-between gap-10 border-b p-8">
              <FollowCard />
              <div>
                <h3 className="text-[22px] font-medium">Follow to unlock</h3>
                <p className="mt-2 text-[16px] text-[#9a9aa6]">They follow you before they get the link. Every tap checks again.</p>
              </div>
            </div>
            <div className="cell flex flex-col justify-between gap-10 border-b p-8 lg:border-r lg:border-b-0">
              <div className="flex flex-col gap-2">
                {["Thanks! Please see DMs.", "Sent you a message!", "Nice! Check your DMs!"].map((r, i) => (
                  <div key={r} className="flex items-center gap-3 rounded-lg bg-[#0c0c10] px-3 py-2.5 text-[14px]">
                    <LogoMark className="!h-4" ink="#fff" /> {r}
                    {i === 0 && <span className="mono ml-auto text-[12px] text-emerald-400">picked</span>}
                  </div>
                ))}
              </div>
              <div>
                <h3 className="text-[22px] font-medium">Replies under the post</h3>
                <p className="mt-2 text-[16px] text-[#9a9aa6]">A public reply goes up with the DM, picked at random so it never looks copied.</p>
              </div>
            </div>
            <div className="cell flex flex-col justify-between gap-10 border-b p-8 lg:border-r lg:border-b-0">
              <div>
                <div className="grid grid-cols-7 gap-1.5">
                  {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                    <div key={i} className="flex h-24 flex-col items-center gap-1.5 rounded-lg border border-[#2a2a32] pt-2">
                      <span className="mono text-[12px] text-[#9a9aa6]">{d}</span>
                      {i < 5 && Array.from({ length: i % 2 ? 2 : 3 }).map((_, j) => <span key={j} className="bar-on h-1.5 w-6 rounded-full bg-[#f00d46]" style={{ animationDelay: `${(i * 3 + j) * 80}ms` }} />)}
                    </div>
                  ))}
                </div>
                <p className="mono mt-3 text-[13px] text-[#9a9aa6]">Posts, reels and stories · published for you</p>
              </div>
              <div>
                <h3 className="text-[22px] font-medium">Content scheduler</h3>
                <p className="mt-2 text-[16px] text-[#9a9aa6]">Plan the week on a calendar. TOKAA posts at the time you pick.</p>
              </div>
            </div>
            <div className="cell flex flex-col justify-between gap-10 p-8">
              <div className="mono flex flex-col gap-2 text-[13px]">
                {[["18:02", "Comment matched LINK", "ok"], ["18:02", "Link DM sent", "sent"], ["18:03", "Saved to Contacts", "ok"]].map(([t, x, s]) => (
                  <div key={x} className="flex gap-3 rounded-lg bg-[#0c0c10] px-3 py-2.5"><span className="text-[#9a9aa6]">{t}</span><span className="flex-1">{x}</span><span className="text-emerald-400">{s}</span></div>
                ))}
              </div>
              <div>
                <h3 className="text-[22px] font-medium">An Activity log you can read</h3>
                <p className="mt-2 text-[16px] text-[#9a9aa6]">Every run shows who it was, what matched and what was sent.</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Steps */}
      <section className="border-b border-[#1c1c22] py-32">
        <div className="wrap">
          <Head eyebrow="Get started" title={"From signup to your first automated DM in minutes."} intro="No code and no setup calls. If you can write a comment, you can build this." />
          <div className="grid overflow-hidden rounded-2xl border border-[#2a2a32] md:grid-cols-3">
            {[
              ["Step 01", "Connect Instagram", "Log in with Facebook and pick your Instagram account. TOKAA only asks for messaging, comments and publishing."],
              ["Step 02", "Pick an automation", "Start from a ready-made one, like Comment for a link or Follow to unlock, and add your link."],
              ["Step 03", "Go live", "Switch it on. Every matching comment gets its DM, and you can watch each one in Activity."],
            ].map(([s, t, d], i) => (
              <Reveal key={s} delay={i * 120} className={`p-8 ${i < 2 ? "border-b border-[#2a2a32] md:border-r md:border-b-0" : ""}`}>
                <p className="mono text-[13px] text-[#ff4d73]">{s}</p>
                <h3 className="mt-16 text-[22px] font-medium">{t}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-[#9a9aa6]">{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Templates */}
      <section id="templates" className="scroll-mt-16 border-b border-[#1c1c22] py-32">
        <div className="wrap">
          <Head eyebrow="Ready-made" title={"Start from an automation that already works."} intro="Each one is a finished set of steps. Change the word, the message or the link and it is yours." />
          <div className="grid overflow-hidden rounded-2xl border border-[#2a2a32] md:grid-cols-2 lg:grid-cols-3">
            {templateCatalog.map((t, i) => {
              const Icon = TEMPLATE_ICONS[t.key] ?? MessageSquareText;
              return (
                <Reveal key={t.key} delay={(i % 3) * 100} className="card-hover -mb-px -mr-px flex flex-col gap-10 border-r border-b border-[#2a2a32] p-8">
                  <div className="flex items-center justify-between">
                    <span className="flex size-11 items-center justify-center rounded-lg bg-[#f00d46]"><Icon className="size-5" /></span>
                    <span className="mono text-[12px] text-[#9a9aa6] uppercase">{t.category}</span>
                  </div>
                  <div>
                    <h3 className="text-[20px] font-medium">{t.name}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#9a9aa6]">{t.summary}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-16 border-b border-[#1c1c22] py-32">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <Reveal>
            <p className="eyebrow mb-5">Questions</p>
            <h2 className="text-[clamp(36px,4.2vw,56px)] leading-[1.04] font-medium tracking-[-0.035em]">Questions,<br />answered.</h2>
            <p className="mt-6 max-w-[360px] text-[19px] leading-relaxed text-[#9a9aa6]">Something missing? Log in and connect your account. It takes about a minute.</p>
          </Reveal>
          <Reveal delay={150}><Faq items={FAQ} /></Reveal>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-32">
        <div className="wrap">
          <Reveal className="hero-glow relative overflow-hidden rounded-3xl border border-[#2a2a32] px-8 py-20 md:px-16">
            <div className="relative z-10 max-w-[560px]">
              <p className="eyebrow mb-5">Get started</p>
              <h2 className="text-[clamp(36px,4.2vw,56px)] leading-[1.04] font-medium tracking-[-0.035em]">Your next comment could be a customer.</h2>
              <p className="mt-6 text-[19px] text-[#c9c9d1]">Connect Instagram, pick an automation and go live today.</p>
              <Link href="/login" className="btn btn-red mt-9">Start for free <ArrowRight className="size-4" /></Link>
            </div>
            <div className="absolute inset-y-0 right-0 hidden w-[45%] grid-cols-5 grid-rows-4 lg:grid">
              {Array.from({ length: 20 }).map((_, i) => (
                <span key={i} className="border-t border-l border-white/10" style={{ background: `rgba(240,13,70,${0.06 + ((i * 7) % 5) * 0.06})` }} />
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#1c1c22] py-16">
        <div className="wrap flex flex-wrap items-start justify-between gap-10">
          <div>
            <Logo dark className="[&_svg]:h-6 [&>span]:text-[19px]" />
            <p className="mt-4 text-[16px] text-[#9a9aa6]">Instagram comments into DMs, on autopilot.</p>
          </div>
          <div className="flex gap-16 text-[15px]">
            <div className="flex flex-col gap-3">
              <span className="mono text-[13px] text-[#6b6b76]">Product</span>
              <a href="#demo" className="text-[#c9c9d1] hover:text-white">How it works</a>
              <a href="#templates" className="text-[#c9c9d1] hover:text-white">Automations</a>
              <Link href="/login" className="text-[#c9c9d1] hover:text-white">Log in</Link>
            </div>
            <div className="flex flex-col gap-3">
              <span className="mono text-[13px] text-[#6b6b76]">Legal</span>
              <Link href="/privacy" className="text-[#c9c9d1] hover:text-white">Privacy</Link>
              <Link href="/data-deletion" className="text-[#c9c9d1] hover:text-white">Data deletion</Link>
            </div>
          </div>
        </div>
        <div className="wrap mt-14 border-t border-[#1c1c22] pt-6 text-[14px] text-[#6b6b76]">© 2026 TOKAA by Zaane</div>
      </footer>
    </div>
  );
}
