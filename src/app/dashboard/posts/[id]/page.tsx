import { notFound } from "next/navigation";
import { selectedAccount } from "@/lib/accounts";
import { db } from "@/lib/supabase/admin";
import { NoAccount, PageHeader } from "@/components/dashboard/no-account";
import { PostComposer } from "../post-composer";

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { current } = await selectedAccount();
  if (!current) return <NoAccount />;
  const { data: post } = await db().from("scheduled_posts").select("*").eq("id", id).eq("account_id", current.id).maybeSingle();
  if (!post) notFound();
  return (
    <>
      <PageHeader title={post.status === "published" ? "Published post" : "Edit post"} sub={`@${current.username ?? "account"}`} />
      <PostComposer initial={post} account={{ username: current.username ?? "you", picture: current.profile_picture_url }} />
    </>
  );
}
