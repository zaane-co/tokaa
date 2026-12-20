import Link from "next/link";
import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { setTriggerActive } from "@/app/dashboard/actions";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import { Badge, linkButton } from "@/components/ui/native";
import { Button } from "@/components/ui/button";

const TRIGGER_LABELS: Record<string, string> = {
  comment_keyword: "Comment keyword",
  dm_keyword: "DM keyword",
  story_reply: "Story reply",
  story_mention: "Story mention",
  welcome: "Welcome (first DM)",
};

export default async function TriggersPage() {
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const [{ data: triggers }, { data: flows }] = await Promise.all([
    db().from("triggers").select("*").eq("account_id", current.id).order("created_at", { ascending: false }),
    db().from("flows").select("id, name").eq("account_id", current.id),
  ]);
  const flowName = new Map((flows ?? []).map((f) => [f.id, f.name]));

  return (
    <div>
      <PageHeader title="Triggers">
        <Link href="/dashboard/triggers/new" className={linkButton()}>New trigger</Link>
      </PageHeader>
      {!triggers?.length ? (
        <p className="text-sm text-muted-foreground">No triggers yet. Create a flow first, then a trigger that starts it.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">Keywords</th>
                <th className="px-4 py-2 font-medium">Post</th>
                <th className="px-4 py-2 font-medium">Flow</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {triggers.map((t) => (
                <tr key={t.id} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <Link href={`/dashboard/triggers/${t.id}`} className="font-medium hover:underline">{t.name || "Untitled"}</Link>
                  </td>
                  <td className="px-4 py-2">{TRIGGER_LABELS[t.type]}</td>
                  <td className="px-4 py-2">{t.keywords.length ? `${t.keywords.join(", ")} (${t.match_type})` : "Any"}</td>
                  <td className="px-4 py-2">{t.type === "comment_keyword" ? t.post_id ?? "Any post" : ""}</td>
                  <td className="px-4 py-2">{(t.flow_id && flowName.get(t.flow_id)) ?? <span className="text-red-600">No flow</span>}</td>
                  <td className="px-4 py-2"><Badge tone={t.is_active ? "green" : "neutral"}>{t.is_active ? "On" : "Off"}</Badge></td>
                  <td className="px-4 py-2 text-right">
                    <form action={setTriggerActive.bind(null, t.id, !t.is_active)}>
                      <Button size="sm" variant="outline">{t.is_active ? "Turn off" : "Turn on"}</Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
