import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { publishedPosts } from "@/lib/site/posts";
import { Reveal } from "../../_landing/parts";
import { ClosingCta, PageHero, fmtDate } from "../../_landing/site";
import { TagPill } from "../../_landing/post-view";

export const revalidate = 60;
export const metadata = { title: "Blog · TOKAA", description: "Guides on growing your Instagram with comment and DM automations." };

export default async function BlogPage() {
  const posts = await publishedPosts("guide");
  const [first, ...rest] = posts;
  return (
    <>
      <PageHero eyebrow="Blog" title="Guides for growing on Instagram." intro="Practical how-tos for comment automations, follow gates and DM funnels." />
      <section className="border-b border-[#1c1c22] py-24">
        <div className="wrap flex flex-col gap-6">
          {!first && <p className="text-[#9a9aa6]">No guides yet.</p>}
          {first && (
            <Reveal>
              <Link href={`/blog/${first.slug}`} className="card-hover group grid overflow-hidden rounded-2xl border border-[#2a2a32] lg:grid-cols-2">
                <div className="hero-glow min-h-[260px]">
                  {first.cover_url && (
                    // eslint-disable-next-line @next/next/no-img-element -- covers can come from any host
                    <img src={first.cover_url} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="flex flex-col justify-between gap-10 p-10">
                  <div className="flex items-center gap-3"><TagPill tag={first.tag} /><span className="mono text-[13px] text-[#9a9aa6]">{fmtDate(first.published_at)}</span></div>
                  <div>
                    <h2 className="text-[clamp(28px,3vw,40px)] leading-tight font-medium tracking-[-0.03em] group-hover:text-[#ff4d73]">{first.title}</h2>
                    <p className="mt-4 text-[17px] leading-relaxed text-[#9a9aa6]">{first.summary}</p>
                  </div>
                  <span className="flex items-center gap-2 text-[15px]">Read the guide <ArrowUpRight className="size-4" /></span>
                </div>
              </Link>
            </Reveal>
          )}
          {rest.length > 0 && (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((p, i) => (
                <Reveal key={p.id} delay={(i % 3) * 100}>
                  <Link href={`/blog/${p.slug}`} className="card-hover group flex h-full flex-col overflow-hidden rounded-2xl border border-[#2a2a32]">
                    <div className="hero-glow aspect-[16/9]">
                      {p.cover_url && (
                        // eslint-disable-next-line @next/next/no-img-element -- covers can come from any host
                        <img src={p.cover_url} alt="" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-4 p-7">
                      <div className="flex items-center gap-3"><TagPill tag={p.tag} /><span className="mono text-[13px] text-[#9a9aa6]">{fmtDate(p.published_at)}</span></div>
                      <h2 className="text-[21px] leading-snug font-medium group-hover:text-[#ff4d73]">{p.title}</h2>
                      <p className="line-clamp-3 text-[15px] text-[#9a9aa6]">{p.summary}</p>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
      <ClosingCta />
    </>
  );
}
