import { notFound } from "next/navigation";
import { accountToken, selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { deleteFlow, type EditorStep } from "@/app/dashboard/actions";
import { NoAccount } from "@/components/dashboard/no-account";
import { listMedia, type IgMedia } from "@/lib/meta/media";
import { MetaApiError } from "@/lib/meta/client";
import { FlowEditor } from "./flow-editor";

export default async function FlowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const [{ data: flow }, { data: steps }, { data: triggers }, { data: account }] = await Promise.all([
    db().from("flows").select("*").eq("id", id).eq("account_id", current.id).maybeSingle(),
    db().from("flow_steps").select("*").eq("flow_id", id).order("position"),
    db().from("triggers").select("*").eq("flow_id", id).eq("account_id", current.id).order("created_at"),
    db().from("connected_accounts").select("*").eq("id", current.id).single(),
  ]);
  if (!flow) notFound();
  const [{ data: others }, { data: flowNames }] = await Promise.all([
    db().from("triggers").select("id, type, keywords, is_active, flow_id").eq("account_id", current.id).order("created_at"),
    db().from("flows").select("id, name").eq("account_id", current.id),
  ]);

  // Posts for the "specific post or reel" picker. A failure only hides the picker.
  let media: IgMedia[] = [];
  let mediaError: string | null = null;
  if (account) {
    try {
      media = await listMedia(accountToken(account), account.instagram_account_id);
    } catch (err) {
      mediaError = err instanceof MetaApiError ? err.describe() : "Could not load your posts.";
    }
  }

  const initial: EditorStep[] = (steps ?? []).map((s) => ({
    id: s.id,
    type: s.type,
    content: s.content as Record<string, unknown>,
    pos: (s.canvas_position as { x: number; y: number } | null) ?? null,
  }));
  return (
    <FlowEditor
      flowId={flow.id}
      initialName={flow.name}
      initialSteps={initial}
      triggers={triggers ?? []}
      commentTrigger={(triggers ?? []).find((t) => t.type === "comment_keyword") ?? null}
      hasOtherTriggers={(triggers ?? []).some((t) => t.type !== "comment_keyword")}
      otherTriggers={(others ?? []).filter((t) => t.flow_id !== flow.id).map((t) => ({
        id: t.id,
        type: t.type,
        keywords: t.keywords,
        is_active: t.is_active,
        flowName: flowNames?.find((f) => f.id === t.flow_id)?.name ?? null,
      }))}
      media={media}
      mediaError={mediaError}
      account={{ username: current.username ?? "you", picture: current.profile_picture_url }}
      onDelete={deleteFlow.bind(null, flow.id)}
    />
  );
}
