"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { signIn, type LoginState } from "./actions";

const input = "h-12 w-full rounded-xl border border-[#2a2a32] bg-[#0c0c10] px-4 text-[15px] text-white outline-none transition-colors placeholder:text-[#6b6b76] focus:border-[#f00d46]";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, { error: null });
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="flex flex-col gap-5">
      <label className="flex flex-col gap-2 text-[14px] text-[#c9c9d1]">
        Email
        <input name="email" type="email" autoComplete="email" required placeholder="you@company.com" className={input} />
      </label>
      <label className="flex flex-col gap-2 text-[14px] text-[#c9c9d1]">
        Password
        <span className="relative">
          <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required placeholder="Your password" className={`${input} pr-12`} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-[#6b6b76] hover:text-white">
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </span>
      </label>
      {state.error && <p className="rounded-lg bg-[#2a0710] px-3 py-2 text-sm text-[#ff8aa5]">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-red mt-1 w-full justify-center disabled:opacity-70">
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
