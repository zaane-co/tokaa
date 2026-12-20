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

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-semibold">{title}</h1>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
