"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, AtSign, CalendarClock, Globe, Settings, Users, Workflow } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  ["Automations", "/dashboard/flows", Workflow],
  ["Scheduler", "/dashboard/posts", CalendarClock],
  ["Contacts", "/dashboard/contacts", Users],
  ["Activity", "/dashboard/logs", Activity],
  ["Website", "/dashboard/site", Globe],
  ["Settings", "/dashboard/settings", Settings],
  ["Accounts", "/dashboard/accounts", AtSign],
] as const;

/** Left sidebar navigation. Triggers live inside each automation. */
export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-1 px-3">
      {links.map(([label, href, Icon]) => {
        const active = path.startsWith(href) || (href === "/dashboard/flows" && path.startsWith("/dashboard/triggers"));
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors",
              active ? "bg-[#e4e4e4] font-medium text-zinc-900" : "text-zinc-600 hover:bg-[#ececec] hover:text-zinc-900",
            )}
          >
            <Icon className="size-5" strokeWidth={1.6} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AccountSwitcher({
  accounts,
  current,
  action,
}: {
  accounts: { id: string; username: string | null; status: string; profile_picture_url?: string | null }[];
  current: string | null;
  action: (formData: FormData) => Promise<void>;
}) {
  if (accounts.length === 0) return null;
  const pic = accounts.find((a) => a.id === current)?.profile_picture_url;
  return (
    <form action={action} className="flex items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-[#ececec]">
      {pic ? (
        // eslint-disable-next-line @next/next/no-img-element -- Instagram CDN avatar
        <img src={pic} alt="" className="size-8 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="size-8 shrink-0 rounded-full bg-[#2563eb]" />
      )}
      <select
        name="account"
        defaultValue={current ?? undefined}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="min-w-0 flex-1 cursor-pointer truncate bg-transparent text-[15px] font-medium outline-none"
        aria-label="Instagram account"
      >
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            @{a.username ?? a.id.slice(0, 8)}
            {a.status !== "active" ? ` (${a.status.replace("_", " ")})` : ""}
          </option>
        ))}
      </select>
    </form>
  );
}
