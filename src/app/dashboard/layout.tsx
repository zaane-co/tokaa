import { LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth/require";
import { selectedAccount } from "@/lib/accounts";
import { signOut } from "@/app/login/actions";
import { switchAccount } from "@/app/dashboard/actions";
import { AccountSwitcher, Nav } from "@/components/dashboard/nav";
import { Logo } from "@/components/brand";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { accounts, current } = await selectedAccount();
  return (
    <div className="flex min-h-screen flex-1">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r bg-[#f7f7f7]">
        <div className="px-6 pt-6 pb-5"><Logo /></div>
        <div className="mx-3 mb-4 border-b pb-4">
          <AccountSwitcher accounts={accounts} current={current?.id ?? null} action={switchAccount} />
        </div>
        <Nav />
        <div className="mt-auto border-t px-3 py-4">
          <p className="truncate px-3 pb-2 text-sm text-zinc-500">{user.email}</p>
          <form action={signOut}>
            <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] text-zinc-600 hover:bg-[#ececec] hover:text-zinc-900">
              <LogOut className="size-5" strokeWidth={1.6} /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-6">{children}</main>
    </div>
  );
}
