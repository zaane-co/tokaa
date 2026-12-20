import { parseSignedRequest } from "@/lib/meta/signed-request";
import { db } from "@/lib/supabase/admin";

/** Meta calls this when an account removes the app: stop using it. */
export async function POST(request: Request) {
  const form = await request.formData();
  const parsed = parseSignedRequest(String(form.get("signed_request") ?? ""));
  if (!parsed) return new Response("Invalid signed_request", { status: 400 });
  if (parsed.user_id) {
    await db()
      .from("connected_accounts")
      .update({ status: "disconnected", status_detail: "The app was removed from this Instagram account." })
      .eq("instagram_account_id", parsed.user_id);
  }
  return Response.json({ success: true });
}
