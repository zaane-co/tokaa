import Link from "next/link";
import { AtSign, MessageCircle, MessageSquareText, Plus, UserPlus } from "lucide-react";
import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { createFlow } from "@/app/dashboard/actions";
import { NoAccount } from "@/components/dashboard/no-account";
import type { Trigger } from "@/lib/supabase/types";
import { templateCatalog } from "@/lib/flows/library";
import { TemplateGallery } from "./template-gallery";

/** One plain sentence saying what starts the automation. */
function describe(t: Pick<Trigger, "type" | "keywords" | "post_id">): { icon: typeof MessageCircle; text: React.ReactNode } {
  const words = t.keywords.length ? (
    <>
      {" "}contains{" "}
      {t.keywords.map((k) => (
        <span key={k} className="mx-0.5 rounded-full border border-[#bfd3fb] bg-[#e8f0fe] px-2 py-0.5 text-[#3b5bdb]">{k}</span>
      ))}
    </>
  ) : (
    " has any word"
  );
  switch (t.type) {
    case "comment_keyword":
      return { icon: MessageSquareText, text: <>Someone comments on {t.post_id ? "a specific post or reel" : "any post or reel"} and the comment{words}</> };
    case "dm_keyword":
      return { icon: MessageCircle, text: <>Someone sends a DM that{words}</> };
    case "story_reply":
      return { icon: MessageCircle, text: <>Someone replies to your story</> };
    case "story_mention":
      return { icon: AtSign, text: <>Someone mentions you in their story</> };
    case "welcome":
      return { icon: UserPlus, text: <>Someone new sends their first DM</> };
  }
}

export default async function AutomationsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const [{ data: flows }, { data: triggers }] = await Promise.all([
    db().from("flows").select("id, name, created_at, template_key").eq("account_id", current.id).order("created_at", { ascending: false }),
    db().from("triggers").select("id, type, keywords, post_id, flow_id, is_active").eq("account_id", current.id).order("created_at"),
  ]);
  const byFlow = new Map<string, NonNullable<typeof triggers>>();
  for (const t of triggers ?? []) if (t.flow_id) byFlow.set(t.flow_id, [...(byFlow.get(t.flow_id) ?? []), t]);
  const inUse: Record<string, number> = {};
  for (const f of flows ?? []) if (f.template_key) inUse[f.template_key] = (inUse[f.template_key] ?? 0) + 1;
  // A new account lands on the ready-made automations.
  const library = tab === "ready" || (tab !== "mine" && !flows?.length);
  const tabClass = (on: boolean) => (on ? "border-b-2 border-zinc-900 pb-2.5 font-semibold text-zinc-900" : "border-b-2 border-transparent pb-2.5 text-zinc-500 hover:text-zinc-900");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Automations</h1>
        <form action={createFlow}>
          <input type="hidden" name="name" value="New automation" />
          <button type="submit" className="flex items-center gap-2 rounded-lg bg-[#2563eb] px-5 py-2.5 font-medium text-white hover:bg-[#1d4ed8]">
            <Plus className="size-5" /> New Automation
          </button>
        </form>
      </div>

      <div className="flex gap-6 border-b text-sm">
        <Link href="/dashboard/flows?tab=mine" className={tabClass(!library)}>
          My automations{flows?.length ? ` (${flows.length})` : ""}
        </Link>
        <Link href="/dashboard/flows?tab=ready" className={tabClass(library)}>
          Ready-made
        </Link>
      </div>

      {library ? (
        <TemplateGallery templates={templateCatalog} inUse={inUse} />
      ) : !flows?.length ? (
        <div className="rounded-2xl bg-[#f3f3f3] p-10 text-center">
          <p className="text-lg font-semibold">No automations yet</p>
          <p className="mt-1 text-zinc-500">
            Start from a{" "}
            <Link href="/dashboard/flows?tab=ready" className="font-medium text-zinc-900 underline">
              ready-made automation
            </Link>{" "}
            or build your own with New Automation.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-[1fr_120px] px-6 text-sm text-zinc-500">
            <span>Name</span>
            <span>Created</span>
          </div>
          {flows.map((f) => {
            const ts = byFlow.get(f.id) ?? [];
            const live = ts.some((t) => t.is_active);
            return (
              <Link key={f.id} href={`/dashboard/flows/${f.id}`} className="grid grid-cols-[1fr_120px] items-start rounded-2xl border bg-white px-6 py-5 transition-colors hover:border-zinc-300 hover:bg-[#fafafa]">
                <div className="flex min-w-0 flex-col gap-2.5">
                  <div className="flex items-center gap-3">
                    <span className={live ? "rounded-md bg-[#F00D46] px-2 py-0.5 text-xs font-semibold text-white" : "rounded-md bg-[#e4e4e4] px-2 py-0.5 text-xs font-semibold text-zinc-600"}>
                      {live ? "LIVE" : "OFF"}
                    </span>
                    <span className="truncate text-lg font-medium">{f.name}</span>
                  </div>
                  {ts.length === 0 ? (
                    <p className="text-sm text-zinc-500">Nothing starts this automation yet. Open it to set one up.</p>
                  ) : (
                    ts.map((t) => {
                      const d = describe(t);
                      return (
                        <p key={t.id} className="flex flex-wrap items-center gap-1 text-sm text-zinc-600">
                          <d.icon className="mr-1 size-4 text-[#c13584]" /> {d.text}
                          {!t.is_active && live && <span className="ml-1 text-zinc-400">(off)</span>}
                        </p>
                      );
                    })
                  )}
                </div>
                <span className="text-sm text-zinc-500">{new Date(f.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
