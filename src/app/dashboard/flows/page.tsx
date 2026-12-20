import Link from "next/link";
import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { createFlow } from "@/app/dashboard/actions";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default async function FlowsPage() {
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const [{ data: flows }, { data: steps }] = await Promise.all([
    db().from("flows").select("id, name, created_at").eq("account_id", current.id).order("created_at", { ascending: false }),
    db().from("flow_steps").select("flow_id").eq("account_id", current.id),
  ]);
  const counts = new Map<string, number>();
  for (const s of steps ?? []) counts.set(s.flow_id, (counts.get(s.flow_id) ?? 0) + 1);

  return (
    <div>
      <PageHeader title="Flows">
        <form action={createFlow} className="flex gap-2">
          <Input name="name" placeholder="New flow name" className="w-56" required />
          <Button type="submit">Create flow</Button>
        </form>
      </PageHeader>
      {!flows?.length ? (
        <p className="text-sm text-muted-foreground">No flows yet. A flow is the list of messages a trigger sends.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {flows.map((f) => (
            <Link key={f.id} href={`/dashboard/flows/${f.id}`} className="rounded-xl border p-4 transition-colors hover:bg-muted">
              <p className="font-medium">{f.name}</p>
              <p className="text-sm text-muted-foreground">{counts.get(f.id) ?? 0} steps</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
