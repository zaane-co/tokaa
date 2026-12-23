import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { NoAccount } from "@/components/dashboard/no-account";
import { SchedulerCalendar } from "./scheduler-calendar";

export default async function PostsPage() {
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const { data } = await db()
    .from("scheduled_posts")
    .select("id, kind, caption, media, publish_at, status, updated_at, error")
    .eq("account_id", current.id)
    .order("publish_at", { ascending: true })
    .limit(1000);
  return <SchedulerCalendar posts={data ?? []} username={current.username ?? "account"} />;
}
