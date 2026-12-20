import { selectedAccount } from "@/lib/accounts";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import { PostComposer } from "../post-composer";

export default async function NewPostPage() {
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  return (
    <>
      <PageHeader title="New post" sub={`Scheduling for @${current.username ?? "account"}`} />
      <PostComposer initial={null} account={{ username: current.username ?? "you", picture: current.profile_picture_url }} />
    </>
  );
}
