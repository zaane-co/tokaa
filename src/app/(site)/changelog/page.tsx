import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { publishedPosts } from "@/lib/site/posts";
import { Reveal } from "../../_landing/parts";
import { ClosingCta, PageHero, fmtDate } from "../../_landing/site";
import { TagPill } from "../../_landing/post-view";

export const revalidate = 60;
export const metadata = { title: "Changelog · TOKAA", description: "Everything new and improved in TOKAA." };

export default async function ChangelogPage() {
  const posts = await publishedPosts("changelog");
  return (
    <>
      <PageHero eyebrow="Changelog" title="Shipping every week." intro="New features, improvements and fixes, newest first." />
      <section className="border-b border-[#1c1c22] py-24">
        <div className="wrap">
          {posts.length === 0 && <p className="text-[#9a9aa6]">Nothing here yet.</p>}
          <ol className="relative flex flex-col">
            {posts.map((p, i) => (
              <Reveal as="li" key={p.id} delay={Math.min(i, 4) * 60} className="grid gap-4 border-t border-[#1c1c22] py-10 first:border-t-0 first:pt-0 md:grid-cols-[220px_1fr]">
                <div className="flex items-center gap-3 md:flex-col md:items-start">
                  <span className="mono text-[14px] text-[#9a9aa6]">{fmtDate(p.published_at)}</span>
                  <TagPill tag={p.tag} />
                </div>
                <Link href={`/changelog/${p.slug}`} className="group block max-w-[760px]">
                  <h2 className="flex items-start gap-3 text-[26px] leading-tight font-medium tracking-[-0.02em] group-hover:text-[#ff4d73]">
                    {p.title} <ArrowUpRight className="mt-1 size-5 shrink-0 text-[#6b6b76] group-hover:text-[#ff4d73]" />
                  </h2>
                  <p className="mt-3 text-[17px] leading-relaxed text-[#9a9aa6]">{p.summary}</p>
                </Link>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>
      <ClosingCta />
    </>
  );
}
