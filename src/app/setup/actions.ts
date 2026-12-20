"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCOUNT_COOKIE } from "@/lib/accounts";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require";
import { db } from "@/lib/supabase/admin";

const choice = z.enum(["own", "client", "employer"]);

/** Step 1 of setup: who the connected Instagram account is for. */
export async function saveAccountFor(accountId: string, formData: FormData) {
  await requireUser();
  const value = choice.safeParse(formData.get("account_for"));
  if (!value.success) redirect(`/setup/${accountId}?error=choose`);
  await db().from("connected_accounts").update({ account_for: value.data }).eq("id", accountId);
  redirect(`/setup/${accountId}?step=2`);
}

const STARTERS = {
  comments: {
    flow: "Send a link from comments",
    trigger: { type: "comment_keyword" as const, name: "Comment LINK for the link", keywords: ["LINK"], public_replies: ["Sent you a DM 📩"] },
    step: { text: "Here it is 👇", buttons: [{ kind: "url", title: "Open link", url: "https://example.com" }] },
  },
  dms: {
    flow: "Reply to DM keyword",
    trigger: { type: "dm_keyword" as const, name: "DM COURSE for links", keywords: ["COURSE"], public_replies: [] as string[] },
    step: {
      text: "Here you go ✨",
      buttons: [
        { kind: "url", title: "Link 1", url: "https://example.com" },
        { kind: "url", title: "Link 2", url: "https://example.com" },
      ],
    },
  },
};

/**
 * Step 3 of setup: create a starter flow plus its trigger, then open the
 * flow to edit. The trigger starts paused so nothing sends with the
 * placeholder link.
 */
export async function createStarter(accountId: string, kind: keyof typeof STARTERS) {
  await requireUser();
  const s = STARTERS[kind];
  const { data: flow, error } = await db().from("flows").insert({ account_id: accountId, name: s.flow }).select("id").single();
  if (error) throw new Error(error.message);
  await db().from("flow_steps").insert({ account_id: accountId, flow_id: flow.id, position: 0, type: "buttons", content: s.step });
  await db().from("triggers").insert({
    account_id: accountId,
    flow_id: flow.id,
    type: s.trigger.type,
    name: s.trigger.name,
    keywords: s.trigger.keywords,
    match_type: "contains",
    public_replies: s.trigger.public_replies,
    is_active: false,
  });
  (await cookies()).set(ACCOUNT_COOKIE, accountId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  redirect(`/dashboard/flows/${flow.id}`);
}

/** "Look around first": just select the account and go to the dashboard. */
export async function skipStarter(accountId: string) {
  await requireUser();
  (await cookies()).set(ACCOUNT_COOKIE, accountId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  redirect("/dashboard/triggers");
}
