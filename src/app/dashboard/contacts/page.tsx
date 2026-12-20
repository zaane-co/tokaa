import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { setHumanTakeover } from "@/app/dashboard/actions";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import { Badge, Select, linkButton } from "@/components/ui/native";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ q?: string; tag?: string }> }) {
  const { q = "", tag = "" } = await searchParams;
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;

  let query = db().from("contacts").select("*", { count: "exact" }).eq("account_id", current.id).order("last_interaction_at", { ascending: false, nullsFirst: false }).limit(200);
  if (tag) query = query.contains("tags", [tag]);
  const search = q.replace(/[%,()]/g, "").trim();
  if (search) query = query.or(`username.ilike.%${search}%,name.ilike.%${search}%,email.ilike.%${search}%`);
  const [{ data: contacts, count }, { data: tagRows }] = await Promise.all([
    query,
    db().from("contacts").select("tags").eq("account_id", current.id).not("tags", "eq", "{}").limit(5000),
  ]);
  const tags = [...new Set((tagRows ?? []).flatMap((r) => r.tags))].sort();
  const exportUrl = `/api/contacts/export?${new URLSearchParams({ account: current.id, ...(q && { q }), ...(tag && { tag }) })}`;

  return (
    <div>
      <PageHeader title={`Contacts${count !== null ? ` (${count})` : ""}`} sub="Everyone who has talked to your automations.">
        <a href={exportUrl} className={linkButton({ variant: "outline" })}>Export CSV</a>
      </PageHeader>
      <form className="mb-4 flex flex-wrap gap-2">
        <Input name="q" defaultValue={q} placeholder="Search username, name or email" className="w-72" />
        <Select name="tag" defaultValue={tag} className="w-48">
          <option value="">All tags</option>
          {tags.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
        <Button type="submit" variant="outline">Filter</Button>
      </form>
      {!contacts?.length ? (
        <p className="text-sm text-muted-foreground">No contacts yet. People appear here when they comment, DM, reply to or mention a story.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-muted-foreground">
              <tr>
                {["Contact", "Email", "Phone", "Tags", "Follows", "Last DM", "Automation"].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {contacts.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <p className="font-medium">{c.username ? `@${c.username}` : c.instagram_scoped_id}</p>
                    {c.name && <p className="text-xs text-muted-foreground">{c.name}</p>}
                  </td>
                  <td className="px-4 py-2">{c.email ?? ""}</td>
                  <td className="px-4 py-2">{c.phone ?? ""}</td>
                  <td className="px-4 py-2"><div className="flex flex-wrap gap-1">{c.tags.map((t) => <Badge key={t} tone="blue">{t}</Badge>)}</div></td>
                  <td className="px-4 py-2">{c.is_following === null ? "" : c.is_following ? "Yes" : "No"}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{c.last_interaction_at ? new Date(c.last_interaction_at).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" }) : ""}</td>
                  <td className="px-4 py-2">
                    <form action={setHumanTakeover.bind(null, c.id, !c.human_takeover)} className="flex items-center gap-2">
                      {c.human_takeover && <Badge tone="amber">Human</Badge>}
                      <Button size="sm" variant="outline">{c.human_takeover ? "Resume bot" : "Take over"}</Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
