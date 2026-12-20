import { notFound } from "next/navigation";
import { accountToken, selectedAccount } from "@/lib/accounts";
import { listMedia, type IgMedia } from "@/lib/meta/media";
import { MetaApiError } from "@/lib/meta/client";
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

  // Posts for the picker. A failure leaves "Any post or reel" usable.
  let media: IgMedia[] = [];
  let mediaError: string | null = null;
  const { data: account } = await db().from("connected_accounts").select("*").eq("id", current.id).single();
  if (account) {
    try {
      media = await listMedia(accountToken(account), account.instagram_account_id, 48);
    } catch (err) {
      mediaError = err instanceof MetaApiError ? err.describe() : "Could not load your posts.";
    }
  }

  return (
    <div>
      <PageHeader title={isNew ? "Add a trigger" : "Edit trigger"}>
        {!isNew && (
          <form action={deleteTrigger.bind(null, id)}><Button variant="outline" size="sm">Delete</Button></form>
        )}
      </PageHeader>
      {!flows?.length && <p className="mb-4 text-sm text-muted-foreground">Create an automation first: a trigger needs something to start.</p>}
      <TriggerForm trigger={trigger} defaultFlow={defaultFlow} flows={flows ?? []} media={media} mediaError={mediaError} action={saveTrigger.bind(null, isNew ? null : id)} />
    </div>
  );
}
