import Link from "next/link";
import { listAccounts } from "@/lib/accounts";
import { disconnectAccount, reactivateAccount, refreshAccountToken, resubscribeAccount } from "@/app/dashboard/actions";
import { PageHeader } from "@/components/dashboard/no-account";
import { Badge, linkButton } from "@/components/ui/native";
import { Button } from "@/components/ui/button";

const daysUntil = (d: string) => Math.round((new Date(d).getTime() - Date.now()) / 86_400_000);
const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Unknown");

export default async function AccountsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const accounts = await listAccounts();
  const metaReady = Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);

  return (
    <div>
      <PageHeader title="Accounts" sub="The Instagram accounts TOKAA runs.">
        {metaReady ? (
          <a href="/api/auth/instagram/start" className={linkButton()}>Connect Instagram account</a>
        ) : (
          <span className={linkButton({ variant: "outline" })} aria-disabled>Connect Instagram account</span>
        )}
      </PageHeader>

      {!metaReady && (
        <p className="mb-4 rounded-lg border border-amber-500 p-3 text-sm">
          The Meta app keys (META_APP_ID and META_APP_SECRET) are not set yet. Add them to the environment to enable connecting accounts.
        </p>
      )}
      {sp.connected && <p className="mb-4 rounded-lg border border-emerald-600 p-3 text-sm">Account connected.{sp.warn === "webhooks" && " The webhook subscription failed; see the account below and try again."}</p>}
      {sp.error && <p className="mb-4 rounded-lg border border-red-600 p-3 text-sm">Could not connect: {sp.error}</p>}

      {accounts.length === 0 ? (
        <p className="text-sm text-muted-foreground">No accounts yet. Each account must first be added as a tester on the Meta app.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {accounts.map((a) => {
            const days = a.token_expires_at ? daysUntil(a.token_expires_at) : null;
            return (
              <div key={a.id} className="flex flex-col gap-3 rounded-xl border p-4">
                <div className="flex items-center gap-3">
                  {a.profile_picture_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.profile_picture_url} alt="" className="size-10 rounded-full" />
                  ) : (
                    <div className="size-10 rounded-full bg-muted" />
                  )}
                  <div className="flex-1">
                    <p className="font-medium">@{a.username ?? "unknown"}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.name ?? `IG ID ${a.instagram_account_id}`}
                      {" · "}
                      {a.account_for ? (
                        { own: "Your business", client: "Client", employer: "Employer" }[a.account_for]
                      ) : (
                        <Link href={`/setup/${a.id}`} className="underline">Finish setup</Link>
                      )}
                    </p>
                  </div>
                  <Badge tone={a.status === "active" ? "green" : a.status === "token_error" ? "amber" : "neutral"}>
                    {a.status === "active" ? "Active" : a.status === "token_error" ? "Token error" : "Disconnected"}
                  </Badge>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-muted-foreground">Token expires</dt>
                  <dd>{a.token_expires_at ? <>{fmt(a.token_expires_at)}{days !== null && ` (${days} days)`}</> : "Never"}</dd>
                  <dt className="text-muted-foreground">Last checked</dt>
                  <dd>{fmt(a.token_refreshed_at)}</dd>
                </dl>
                {a.status_detail && <p className="text-sm text-red-600">{a.status_detail}</p>}
                <div className="flex flex-wrap gap-2">
                  <form action={refreshAccountToken.bind(null, a.id)}><Button size="sm" variant="outline">Check token</Button></form>
                  <form action={resubscribeAccount.bind(null, a.id)}><Button size="sm" variant="outline">Resubscribe webhooks</Button></form>
                  {a.status === "disconnected" ? (
                    <form action={reactivateAccount.bind(null, a.id)}><Button size="sm" variant="outline">Reactivate</Button></form>
                  ) : (
                    <form action={disconnectAccount.bind(null, a.id)}><Button size="sm" variant="outline">Pause automations</Button></form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
