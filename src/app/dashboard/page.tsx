import { redirect } from "next/navigation";
import { selectedAccount } from "@/lib/accounts";

export default async function DashboardHome() {
  const { current } = await selectedAccount();
  redirect(current ? "/dashboard/triggers" : "/dashboard/accounts");
}
