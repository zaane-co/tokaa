import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Markdown } from "@/lib/site/markdown";
import type { SitePost } from "@/lib/site/posts";
import { Reveal } from "./parts";
import { ClosingCta, PageHero, fmtDate } from "./site";

/** Solid tag colours: New red, Improved white, Fixed green, anything else grey. */
export function TagPill({ tag }: { tag: string }) {
  if (!tag) return null;
  const cls = tag === "New" ? "bg-[#f00d46] text-white" : tag === "Improved" ? "bg-white text-[#050507]" : tag === "Fixed" ? "bg-emerald-500 text-[#050507]" : "bg-[#26262d] text-white";
  return <span className={`mono rounded-md px-2 py-0.5 text-[12px] ${cls}`}>{tag}</span>;
}

/** A full post page, used by both the changelog and the blog. */
export function PostPage({ post, more, base, label }: { post: SitePost; more: SitePost[]; base: string; label: string }) {
  return (
    <>
      <PageHero eyebrow={label} title={post.title} intro={post.summary} back={[`All ${label.toLowerCase()}`, base]}>
        <div className="flex items-center gap-3 text-[14px] text-[#9a9aa6]">
          <TagPill tag={post.tag} />
          <span className="mono">{fmtDate(post.published_at)}</span>
        </div>
      </PageHero>
      <article className="border-b border-[#1c1c22] py-20">
        <div className="wrap">
          <Reveal className="max-w-[760px]">
            {post.cover_url && (
              // eslint-disable-next-line @next/next/no-img-element -- covers can come from any host
              <img src={post.cover_url} alt="" className="mb-12 w-full rounded-2xl border border-[#2a2a32]" />
            )}
            <Markdown source={post.body} />
          </Reveal>
        </div>
      </article>
      {more.length > 0 && (
        <section className="border-b border-[#1c1c22] py-24">
          <div className="wrap">
            <p className="eyebrow mb-8">More {label.toLowerCase()}</p>
            <div className="grid overflow-hidden rounded-2xl border border-[#2a2a32] md:grid-cols-3">
              {more.map((m) => (
                <Link key={m.slug} href={`${base}/${m.slug}`} className="card-hover group -mr-px flex flex-col gap-6 border-r border-[#2a2a32] p-8">
                  <div className="flex items-center justify-between">
                    <span className="mono text-[13px] text-[#9a9aa6]">{fmtDate(m.published_at)}</span>
                    <ArrowUpRight className="size-5 text-[#6b6b76] group-hover:text-white" />
                  </div>
                  <div>
                    <h3 className="text-[19px] font-medium">{m.title}</h3>
                    <p className="mt-2 line-clamp-3 text-[15px] text-[#9a9aa6]">{m.summary}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
      <ClosingCta />
    </>
  );
}
