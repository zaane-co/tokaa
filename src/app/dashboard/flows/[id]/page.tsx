import { notFound } from "next/navigation";
import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { deleteFlow, type EditorStep } from "@/app/dashboard/actions";
import { NoAccount } from "@/components/dashboard/no-account";
import { FlowEditor } from "./flow-editor";

export default async function FlowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const [{ data: flow }, { data: steps }, { data: triggers }] = await Promise.all([
    db().from("flows").select("*").eq("id", id).eq("account_id", current.id).maybeSingle(),
    db().from("flow_steps").select("*").eq("flow_id", id).order("position"),
    db().from("triggers").select("name, type, keywords, is_active").eq("flow_id", id).eq("account_id", current.id),
  ]);
  if (!flow) notFound();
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
      onDelete={deleteFlow.bind(null, flow.id)}
    />
  );
}
