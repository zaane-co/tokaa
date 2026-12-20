import { requireUser } from "@/lib/auth/require";
import { selectedAccount } from "@/lib/accounts";
import { signOut } from "@/app/login/actions";
import { switchAccount } from "@/app/dashboard/actions";
import { AccountSwitcher, Nav } from "@/components/dashboard/nav";
import { Button } from "@/components/ui/button";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { accounts, current } = await selectedAccount();
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between gap-4 border-b px-6 py-3">
        <div className="flex items-center gap-4">
          <span className="font-semibold">IG DM Automation</span>
          <AccountSwitcher accounts={accounts} current={current?.id ?? null} action={switchAccount} />
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="hidden text-muted-foreground sm:inline">{user.email}</span>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm">Sign out</Button>
          </form>
        </div>
      </header>
      <Nav />
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
