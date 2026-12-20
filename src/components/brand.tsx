import { cn } from "@/lib/utils";

export const BRAND_RED = "#F00D46";

/** The TOKAA "t" mark: three blocks on a grid. */
export function LogoMark({ className, ink = "#080A08" }: { className?: string; ink?: string }) {
  return (
    <svg viewBox="0 0 272 544" className={cn("h-7 w-auto", className)} aria-hidden="true">
      <rect width="136" height="136" fill={ink} />
      <rect x="136" y="136" width="136" height="136" fill={BRAND_RED} />
      <path d="M0 272H136V408H272V544H136L0 408Z" fill={ink} />
    </svg>
  );
}

/** Mark plus the TOKAA wordmark. */
export function Logo({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark ink={dark ? "#ffffff" : "#080A08"} />
      <span className={cn("text-[22px] leading-none font-black tracking-tight", dark ? "text-white" : "text-[#080A08]")}>TOKAA</span>
    </span>
  );
}
