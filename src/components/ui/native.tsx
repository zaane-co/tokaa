import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

/** Native form controls styled to match the shadcn Input. */
const field =
  "w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

export function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(field, "h-8 py-0", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(field, "min-h-20", className)} {...props} />;
}

export function Badge({ tone = "neutral", children }: { tone?: "green" | "amber" | "red" | "neutral" | "blue"; children: React.ReactNode }) {
  const tones = {
    green: "bg-emerald-600 text-white",
    amber: "bg-amber-500 text-white",
    red: "bg-red-600 text-white",
    blue: "bg-blue-600 text-white",
    neutral: "bg-zinc-600 text-white",
  };
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** Button styles for <a>/<Link>, merged the same way the Button component does. */
export function linkButton(...args: Parameters<typeof buttonVariants>) {
  return cn(buttonVariants(...args));
}
