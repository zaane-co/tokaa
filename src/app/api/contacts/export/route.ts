import { type NextRequest } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";

/** CSV export of one account's contacts, with the same filters as the page. */
export async function GET(request: NextRequest) {
  if (!(await currentUser())) return new Response("Unauthorized", { status: 401 });
  const p = request.nextUrl.searchParams;
  const accountId = p.get("account");
  if (!accountId) return new Response("Missing account", { status: 400 });

  let q = db().from("contacts").select("*").eq("account_id", accountId).order("created_at", { ascending: false }).limit(50000);
  const tag = p.get("tag");
  if (tag) q = q.contains("tags", [tag]);
  const search = p.get("q")?.replace(/[%,()]/g, "");
  if (search) q = q.or(`username.ilike.%${search}%,name.ilike.%${search}%,email.ilike.%${search}%`);
  const { data, error } = await q;
  if (error) return new Response(error.message, { status: 500 });

  const cols = ["username", "name", "email", "phone", "tags", "is_following", "last_interaction_at", "created_at", "custom_fields"] as const;
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? "" : Array.isArray(v) ? v.join("|") : typeof v === "object" ? JSON.stringify(v) : String(v);
    // Quote, and neutralise spreadsheet formulas.
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const csv = [cols.join(","), ...data.map((c) => cols.map((k) => cell(c[k])).join(","))].join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="contacts.csv"` },
  });
}
