import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const { data: a } = await db().from("connected_accounts").select("fallback_enabled, fallback_message, sends_per_minute").eq("id", current.id).single();
  return (
    <div>
      <PageHeader title="Settings" sub={`How @${current.username ?? "this account"} replies when nothing else matches.`} />
      <SettingsForm fallbackEnabled={a?.fallback_enabled ?? false} fallbackMessage={a?.fallback_message ?? ""} sendsPerMinute={a?.sends_per_minute ?? 30} />
    </div>
  );
}
