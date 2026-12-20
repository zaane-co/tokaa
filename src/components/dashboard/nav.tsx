"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  ["Triggers", "/dashboard/triggers"],
  ["Flows", "/dashboard/flows"],
  ["Contacts", "/dashboard/contacts"],
  ["Logs", "/dashboard/logs"],
  ["Settings", "/dashboard/settings"],
  ["Accounts", "/dashboard/accounts"],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b px-6">
      {links.map(([label, href]) => (
        <Link
          key={href}
          href={href}
          className={cn(
            "border-b-2 px-3 py-2.5 text-sm transition-colors",
            path.startsWith(href) ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function AccountSwitcher({
  accounts,
  current,
  action,
}: {
  accounts: { id: string; username: string | null; status: string }[];
  current: string | null;
  action: (formData: FormData) => Promise<void>;
}) {
  if (accounts.length === 0) return null;
  return (
    <form action={action}>
      <select
        name="account"
        defaultValue={current ?? undefined}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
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
