import Link from "next/link";
import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import { Badge } from "@/components/ui/native";
import { cn } from "@/lib/utils";

const when = (d: string) => new Date(d).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "medium" });

function summary(payload: unknown): string {
  const p = payload as Record<string, unknown> | null;
  if (!p) return "";
  if (p.kind === "comment") return `Comment: "${p.text}" on media ${p.mediaId ?? "?"}`;
  if (p.kind === "message") return p.storyReply ? `Story reply: "${p.text ?? ""}"` : `DM: "${p.text ?? (p.quickReplyPayload ? "quick reply" : "attachment")}"`;
  if (p.kind === "postback") return `Button tap: ${p.title ?? p.payload}`;
  if (p.kind === "story_mention") return "Story mention";
  if (p.public_reply) return `Public reply: "${(p.public_reply as { text: string }).text}"`;
  if (p.follow_check) return "Follow check";
  const m = p.message as Record<string, unknown> | undefined;
  const prefix = p.private_reply ? "Private reply" : "DM";
  if (m?.text) return `${prefix}: "${m.text}"`;
  const tpl = (m?.attachment as { payload?: { template_type?: string; text?: string; elements?: { title: string }[] } })?.payload;
  if (tpl) return `${prefix} (${tpl.template_type}): "${tpl.text ?? tpl.elements?.[0]?.title ?? ""}"`;
  return JSON.stringify(p).slice(0, 120);
}

export default async function LogsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "messages" } = await searchParams;
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;

  return (
    <div>
      <PageHeader title="Activity" sub="Every message in and out, newest first." />
      <div className="mb-4 flex gap-2">
        {[["messages", "Messages"], ["webhooks", "Webhook events"]].map(([v, l]) => (
          <Link key={v} href={`?tab=${v}`} className={cn("rounded-lg border px-3 py-1.5 text-sm", tab === v ? "bg-foreground text-background" : "hover:bg-muted")}>{l}</Link>
        ))}
      </div>
      {tab === "webhooks" ? <Webhooks accountId={current.id} /> : <Messages accountId={current.id} />}
    </div>
  );
}

async function Messages({ accountId }: { accountId: string }) {
  const [{ data: logs }, { data: contacts }] = await Promise.all([
    db().from("message_logs").select("*").eq("account_id", accountId).order("created_at", { ascending: false }).limit(200),
    db().from("contacts").select("id, username, instagram_scoped_id").eq("account_id", accountId).limit(5000),
  ]);
  const who = new Map((contacts ?? []).map((c) => [c.id, c.username ? `@${c.username}` : c.instagram_scoped_id]));
  if (!logs?.length) return <p className="text-sm text-muted-foreground">No messages yet.</p>;
  const tone = (s: string) => (s === "sent" ? "green" : s === "received" ? "blue" : s === "failed" ? "red" : s === "blocked" || s === "rate_limited" ? "amber" : "neutral") as "green";
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>{["Time", "Contact", "Direction", "Status", "Content", "Error"].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id} className="border-b align-top last:border-0">
              <td className="px-4 py-2 whitespace-nowrap">{when(l.created_at)}</td>
              <td className="px-4 py-2">{l.contact_id ? who.get(l.contact_id) ?? "" : ""}</td>
              <td className="px-4 py-2">{l.direction === "inbound" ? "In" : "Out"}</td>
              <td className="px-4 py-2"><Badge tone={tone(l.status)}>{l.status.replace("_", " ")}</Badge></td>
              <td className="max-w-md px-4 py-2 break-words">{summary(l.payload)}</td>
              <td className="max-w-sm px-4 py-2 break-words text-red-600">{l.error ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Webhooks({ accountId }: { accountId: string }) {
  const { data: events } = await db()
    .from("webhook_events")
    .select("*")
    .or(`account_id.eq.${accountId},account_id.is.null`)
    .order("received_at", { ascending: false })
    .limit(100);
  if (!events?.length) return <p className="text-sm text-muted-foreground">No webhook events yet. Use the Test button in the Meta dashboard to send one.</p>;
  return (
    <div className="flex flex-col gap-2">
      {events.map((e) => (
        <details key={e.id} className="rounded-xl border p-3 text-sm">
          <summary className="flex cursor-pointer flex-wrap items-center gap-3">
            <span className="whitespace-nowrap">{when(e.received_at)}</span>
            <Badge tone={e.error ? "red" : e.processed_at ? "green" : "amber"}>{e.error ? "Error" : e.processed_at ? "Processed" : "Pending"}</Badge>
            {!e.account_id && <Badge>No matching account</Badge>}
            {e.error && <span className="text-red-600">{e.error}</span>}
          </summary>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 text-xs">{JSON.stringify(e.raw, null, 2)}</pre>
        </details>
      ))}
    </div>
  );
}
