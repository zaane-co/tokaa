import Link from "next/link";
import { linkButton } from "@/components/ui/native";

export function NoAccount() {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border p-6">
      <p className="font-medium">No Instagram account connected yet</p>
      <p className="text-sm text-muted-foreground">Connect an account to set up triggers, flows and contacts.</p>
      <Link href="/dashboard/accounts" className={linkButton()}>Go to Accounts</Link>
    </div>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-zinc-500">{sub}</p>}
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
