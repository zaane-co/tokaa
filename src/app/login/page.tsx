import { Logo, LogoMark } from "@/components/brand";
import { LoginForm } from "./login-form";

function Bubble({ me, children }: { me?: boolean; children: React.ReactNode }) {
  return (
    <span className={me ? "self-end rounded-2xl rounded-br-md bg-[#F00D46] px-4 py-2.5 text-white" : "self-start rounded-2xl rounded-bl-md bg-[#1d1f1d] px-4 py-2.5 text-zinc-100"}>
      {children}
    </span>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-screen flex-1 lg:grid-cols-2">
      <section className="flex flex-col px-8 py-8 sm:px-14">
        <Logo />
        <div className="my-auto w-full max-w-sm py-12">
          <h1 className="text-4xl font-black tracking-tight">Welcome back</h1>
          <p className="mt-2 text-zinc-500">Sign in to run your Instagram DMs.</p>
          <div className="mt-8">
            <LoginForm />
          </div>
          <p className="mt-6 text-sm text-zinc-500">Access is by invitation only.</p>
        </div>
      </section>
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#080A08] p-14 text-white lg:flex">
        <LogoMark ink="#ffffff" className="absolute right-14 bottom-14 h-56" />
        <p className="max-w-md text-4xl leading-tight font-black tracking-tight">
          Every comment and DM answered, <span className="text-[#F00D46]">while you sleep.</span>
        </p>
        <div className="relative flex max-w-sm flex-col gap-2.5 text-[15px]">
          <span className="text-xs text-zinc-500">Comment on your reel</span>
          <Bubble>PRICE</Bubble>
          <span className="mt-2 text-xs text-zinc-500">Sent by TOKAA</span>
          <Bubble me>Hey! Here is the price list 👇</Bubble>
          <span className="self-end rounded-xl border border-[#2a2d2a] px-4 py-2 text-sm">Open price list</span>
        </div>
      </section>
    </main>
  );
}
