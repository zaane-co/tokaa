import Link from "next/link";
import { Logo } from "@/components/brand";
import { HeroTiles } from "../_landing/parts";
import { LoginForm } from "./login-form";
import "../_landing/landing.css";

export const metadata = { title: "Log in · TOKAA" };

export default function LoginPage() {
  return (
    <main className="lp grid min-h-screen flex-1 lg:grid-cols-[minmax(440px,0.9fr)_1.1fr]">
      <section className="flex flex-col border-[#1c1c22] px-8 py-8 sm:px-14 lg:border-r">
        <Link href="/" aria-label="TOKAA home" className="w-fit"><Logo dark className="[&_svg]:h-6 [&>span]:text-[19px]" /></Link>
        <div className="my-auto w-full max-w-[400px] py-12">
          <p className="eyebrow mb-5">Log in</p>
          <h1 className="text-[44px] leading-[1.02] font-medium tracking-[-0.04em]">Welcome back.</h1>
          <p className="mt-3 text-[17px] text-[#9a9aa6]">Sign in to run your Instagram DMs.</p>
          <div className="mt-10">
            <LoginForm />
          </div>
          <p className="mt-8 border-t border-[#1c1c22] pt-6 text-[14px] text-[#6b6b76]">
            Access is by invitation only. <Link href="/" className="text-[#c9c9d1] hover:text-white">Back to the website</Link>
          </p>
        </div>
        <p className="mono text-[12px] text-[#6b6b76]">© 2026 TOKAA by Zaane</p>
      </section>

      <section className="hero-glow relative hidden overflow-hidden lg:block">
        <span className="beam" style={{ left: "30%" }} />
        <span className="beam" style={{ left: "44%", animationDelay: "2s" }} />
        <HeroTiles />
        <div className="relative z-10 p-14">
          <p className="max-w-[520px] text-[clamp(36px,3.4vw,52px)] leading-[1.04] font-medium tracking-[-0.04em]">
            Every comment and DM answered, <span className="text-[#ff4d73]">while you sleep.</span>
          </p>
          <div className="mt-10 flex max-w-[310px] flex-col gap-2.5 text-[15px]">
            <span className="mono text-[12px] text-[#c9c9d1]">Comment on your reel</span>
            <span className="self-start rounded-2xl rounded-bl-md border border-[#2a2a32] bg-[#0c0c10] px-4 py-2.5">PRICE</span>
            <span className="mono mt-2 self-end text-[12px] text-[#c9c9d1]">Sent by TOKAA · 2s later</span>
            <span className="self-end rounded-2xl rounded-br-md bg-[#f00d46] px-4 py-2.5">Hey! Here is the price list 👇</span>
            <span className="self-end rounded-xl border border-white/30 bg-[#0c0c10] px-4 py-2 text-sm">Open price list</span>
          </div>
        </div>
      </section>
    </main>
  );
}
