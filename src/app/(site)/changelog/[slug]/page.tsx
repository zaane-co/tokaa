import { notFound } from "next/navigation";
import { publishedPost, publishedPosts } from "@/lib/site/posts";
import { PostPage } from "../../../_landing/post-view";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await publishedPost("changelog", (await params).slug);
  return p ? { title: `${p.title} · TOKAA changelog`, description: p.summary } : {};
}

export default async function ChangelogPost({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [post, all] = await Promise.all([publishedPost("changelog", slug), publishedPosts("changelog", 4)]);
  if (!post) notFound();
  return <PostPage post={post} more={all.filter((p) => p.slug !== slug).slice(0, 3)} base="/changelog" label="Changelog" />;
}
