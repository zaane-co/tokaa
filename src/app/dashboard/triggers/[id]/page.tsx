import { notFound } from "next/navigation";
import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { deleteTrigger, saveTrigger } from "@/app/dashboard/actions";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import { Button } from "@/components/ui/button";
import { TriggerForm } from "./trigger-form";

export default async function TriggerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ flow?: string }> }) {
  const { id } = await params;
  const { flow: defaultFlow } = await searchParams;
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const isNew = id === "new";
  const [{ data: trigger }, { data: flows }] = await Promise.all([
    isNew ? Promise.resolve({ data: null }) : db().from("triggers").select("*").eq("id", id).eq("account_id", current.id).maybeSingle(),
    db().from("flows").select("id, name").eq("account_id", current.id).order("name"),
  ]);
  if (!isNew && !trigger) notFound();

  return (
    <div>
      <PageHeader title={isNew ? "Add a trigger" : "Edit trigger"}>
        {!isNew && (
          <form action={deleteTrigger.bind(null, id)}><Button variant="outline" size="sm">Delete</Button></form>
        )}
      </PageHeader>
      {!flows?.length && <p className="mb-4 text-sm text-muted-foreground">Create an automation first: a trigger needs something to start.</p>}
      <TriggerForm trigger={trigger} defaultFlow={defaultFlow} flows={flows ?? []} action={saveTrigger.bind(null, isNew ? null : id)} />
    </div>
  );
}
