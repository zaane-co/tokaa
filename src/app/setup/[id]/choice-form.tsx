"use client";

import { useState } from "react";
import { Briefcase, Building2, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const OPTIONS = [
  { value: "own", label: "For my own business", icon: Building2 },
  { value: "client", label: "For a client", icon: Briefcase },
  { value: "employer", label: "For my employer", icon: UserRound },
] as const;

export function ChoiceForm({ action, initial }: { action: (fd: FormData) => void; initial: string | null }) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <form action={action} className="flex flex-1 flex-col">
      <div className="space-y-4">
        {OPTIONS.map(({ value: v, label, icon: Icon }) => {
          const on = value === v;
          return (
            <label
              key={v}
              className={cn(
                "flex cursor-pointer items-center gap-4 rounded-xl border bg-white px-6 py-6 transition-colors hover:border-zinc-400",
                on && "border-zinc-900 ring-1 ring-zinc-900",
              )}
            >
              <Icon className="size-5 text-zinc-700" />
              <span className="flex-1 font-medium">{label}</span>
              <input type="radio" name="account_for" value={v} checked={on} onChange={() => setValue(v)} className="size-5 accent-zinc-900" />
            </label>
          );
        })}
      </div>
      <div className="mt-auto flex justify-end pt-10">
        <Button type="submit" size="lg" disabled={!value}>Next</Button>
      </div>
    </form>
  );
}
