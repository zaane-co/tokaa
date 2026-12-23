import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand";
import { Reveal } from "./parts";

const NAV: [string, string][] = [
  ["Automations", "/automations"],
  ["Features", "/features"],
  ["Changelog", "/changelog"],
  ["Blog", "/blog"],
];

export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-[#1c1c22] bg-[#050507]/70 backdrop-blur-xl">
      <div className="wrap flex h-[72px] items-center justify-between">
        <Link href="/" aria-label="TOKAA home"><Logo dark className="[&_svg]:h-6 [&>span]:text-[19px]" /></Link>
        <nav className="hidden items-center gap-8 text-[15px] text-[#c9c9d1] md:flex">
          {NAV.map(([l, h]) => <Link key={h} href={h} className="hover:text-white">{l}</Link>)}
          <Link href="/login" className="hover:text-white">Log in</Link>
        </nav>
        <Link href="/login" className="btn btn-red !h-10 !px-5">Start free</Link>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-[#1c1c22] py-16">
      <div className="wrap flex flex-wrap items-start justify-between gap-10">
        <div>
          <Logo dark className="[&_svg]:h-6 [&>span]:text-[19px]" />
          <p className="mt-4 text-[16px] text-[#9a9aa6]">Instagram comments into DMs, on autopilot.</p>
        </div>
        <div className="flex flex-wrap gap-16 text-[15px]">
          <div className="flex flex-col gap-3">
            <span className="mono text-[13px] text-[#6b6b76]">Product</span>
            <Link href="/automations" className="text-[#c9c9d1] hover:text-white">Automations</Link>
            <Link href="/features" className="text-[#c9c9d1] hover:text-white">Features</Link>
            <Link href="/changelog" className="text-[#c9c9d1] hover:text-white">Changelog</Link>
          </div>
          <div className="flex flex-col gap-3">
            <span className="mono text-[13px] text-[#6b6b76]">Resources</span>
            <Link href="/blog" className="text-[#c9c9d1] hover:text-white">Blog</Link>
            <Link href="/#faq" className="text-[#c9c9d1] hover:text-white">Questions</Link>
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
  );
}

/** Section heading: eyebrow and big title on the left, intro on the right. */
export function Head({ eyebrow, title, intro }: { eyebrow: string; title: React.ReactNode; intro: string }) {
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

/** Top of an inner page, with the hero glow. */
export function PageHero({ eyebrow, title, intro, back, children }: { eyebrow: string; title: string; intro?: string; back?: [string, string]; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-[#1c1c22] pt-[72px]">
      <div className="pointer-events-none absolute inset-0 opacity-70 [background:radial-gradient(50%_80%_at_85%_0%,rgba(240,13,70,.35),transparent_70%)]" />
      <div className="wrap relative py-24">
        {back && (
          <Reveal>
            <Link href={back[1]} className="mono mb-8 inline-flex items-center gap-2 text-[13px] text-[#9a9aa6] hover:text-white">
              <ArrowRight className="size-3.5 rotate-180" /> {back[0]}
            </Link>
          </Reveal>
        )}
        <Reveal><p className="eyebrow mb-5">{eyebrow}</p></Reveal>
        <Reveal delay={100}>
          <h1 className="max-w-[900px] text-[clamp(40px,5vw,72px)] leading-[1.02] font-medium tracking-[-0.04em] [text-wrap:balance]">{title}</h1>
        </Reveal>
        {intro && <Reveal delay={200}><p className="mt-6 max-w-[620px] text-[20px] leading-relaxed text-[#c9c9d1]">{intro}</p></Reveal>}
        {children && <Reveal delay={300} className="mt-9">{children}</Reveal>}
      </div>
    </section>
  );
}

/** The closing call to action used on every page. */
export function ClosingCta({ title = "Your next comment could be a customer." }: { title?: string }) {
  return (
    <section className="py-32">
      <div className="wrap">
        <Reveal className="hero-glow relative overflow-hidden rounded-3xl border border-[#2a2a32] px-8 py-20 md:px-16">
          <div className="relative z-10 max-w-[560px]">
            <p className="eyebrow mb-5">Get started</p>
            <h2 className="text-[clamp(36px,4.2vw,56px)] leading-[1.04] font-medium tracking-[-0.035em]">{title}</h2>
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
  );
}

export const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
