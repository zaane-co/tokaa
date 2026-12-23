import { selectedAccount } from "@/lib/accounts";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import { PostComposer } from "../post-composer";

/** A calendar slot's time, if it is a valid date still in the future. */
function futureIso(at: string | undefined) {
  if (!at) return undefined;
  const t = Date.parse(at);
  return !Number.isNaN(t) && t > Date.now() ? at : undefined;
}

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ at?: string; kind?: string }> }) {
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const { at, kind } = await searchParams;
  // From a calendar slot: start at that time, if it is still in the future.
  const startAt = futureIso(at);
  const startKind = kind === "post" || kind === "reel" || kind === "story" ? kind : undefined;
  return (
    <>
      <PageHeader title="New post" sub={`Scheduling for @${current.username ?? "account"}`} />
      <PostComposer initial={null} startAt={startAt} startKind={startKind} account={{ username: current.username ?? "you", picture: current.profile_picture_url }} />
    </>
  );
}
