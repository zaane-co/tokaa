import { randomBytes } from "node:crypto";
import { parseSignedRequest } from "@/lib/meta/signed-request";
import { db } from "@/lib/supabase/admin";
import { appEnv } from "@/lib/env";

/** Meta data deletion callback: deletes the account and all its data. */
export async function POST(request: Request) {
  const form = await request.formData();
  const parsed = parseSignedRequest(String(form.get("signed_request") ?? ""));
  if (!parsed) return new Response("Invalid signed_request", { status: 400 });
  if (parsed.user_id) await db().from("connected_accounts").delete().eq("instagram_account_id", parsed.user_id);
  const code = randomBytes(8).toString("hex");
  return Response.json({ url: `${appEnv().NEXT_PUBLIC_APP_URL}/data-deletion?code=${code}`, confirmation_code: code });
}
