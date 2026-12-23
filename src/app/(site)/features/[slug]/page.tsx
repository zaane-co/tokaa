import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { FEATURES, getFeature } from "@/lib/site/features";
import { templateCatalog } from "@/lib/flows/library";
import { Reveal } from "../../../_landing/parts";
import { ClosingCta, PageHero } from "../../../_landing/site";
import { FEATURE_ICON, TEMPLATE_ICON } from "../../../_landing/icons";

export function generateStaticParams() {
  return FEATURES.map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const f = getFeature((await params).slug);
  return f ? { title: `${f.name} · TOKAA`, description: f.summary } : {};
}

export default async function FeaturePage({ params }: { params: Promise<{ slug: string }> }) {
  const f = getFeature((await params).slug);
  if (!f) notFound();
  const Icon = FEATURE_ICON[f.icon];
  const used = templateCatalog.filter((t) => f.automations?.includes(t.key));
  const others = FEATURES.filter((x) => x.slug !== f.slug).slice(0, 3);

  return (
    <>
      <PageHero eyebrow="Feature" title={f.name} intro={f.intro} back={["All features", "/features"]}>
        <Link href="/login" className="btn btn-red">Start for free</Link>
      </PageHero>

      <section className="border-b border-[#1c1c22] py-24">
        <div className="wrap grid overflow-hidden rounded-2xl border border-[#2a2a32] md:grid-cols-3">
          {f.points.map((p, i) => (
            <Reveal key={p.title} delay={i * 120} className={`flex flex-col gap-14 p-8 ${i < 2 ? "border-b border-[#2a2a32] md:border-r md:border-b-0" : ""}`}>
              <span className="mono text-[13px] text-[#ff4d73]">0{i + 1}</span>
              <div>
                <h2 className="text-[22px] font-medium">{p.title}</h2>
                <p className="mt-2 text-[16px] leading-relaxed text-[#9a9aa6]">{p.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-b border-[#1c1c22] py-24">
        <div className="wrap grid gap-12 lg:grid-cols-2">
          <Reveal>
            <p className="eyebrow mb-6">How to use it</p>
            <ol className="flex flex-col gap-5">
              {f.how.map((s, i) => (
                <li key={s} className="flex gap-4">
                  <span className="mono flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#f00d46] text-[13px]">{i + 1}</span>
                  <span className="pt-1 text-[18px] text-[#c9c9d1]">{s}</span>
                </li>
              ))}
            </ol>
          </Reveal>
          <Reveal delay={150} className="hero-glow relative flex min-h-[260px] items-center justify-center overflow-hidden rounded-2xl border border-[#2a2a32]">
            <div className="grid grid-cols-4 gap-0">
              {Array.from({ length: 12 }).map((_, i) => (
                <span key={i} className={`flex size-16 items-center justify-center border border-white/10 ${i === 5 ? "tile on !static" : ""}`}>
                  {i === 5 && <Icon className="size-6" />}
                </span>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {used.length > 0 && (
        <section className="border-b border-[#1c1c22] py-24">
          <div className="wrap">
            <p className="eyebrow mb-8">Ready-made automations that use it</p>
            <div className="grid gap-3 md:grid-cols-3">
              {used.map((t) => {
                const TI = TEMPLATE_ICON[t.icon];
                return (
                  <Link key={t.key} href={`/automations/${t.key}`} className="card-hover flex items-center gap-4 rounded-2xl border border-[#2a2a32] p-5">
                    <span className="flex size-10 items-center justify-center rounded-lg bg-[#f00d46]"><TI className="size-5" /></span>
                    <span className="flex-1 text-[17px]">{t.name}</span>
                    <ArrowUpRight className="size-5 text-[#6b6b76]" />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="border-b border-[#1c1c22] py-24">
        <div className="wrap">
          <p className="eyebrow mb-8">More features</p>
          <div className="grid overflow-hidden rounded-2xl border border-[#2a2a32] md:grid-cols-3">
            {others.map((o) => {
              const OI = FEATURE_ICON[o.icon];
              return (
                <Link key={o.slug} href={`/features/${o.slug}`} className="card-hover group -mr-px flex flex-col gap-6 border-r border-[#2a2a32] p-8">
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-lg bg-[#f00d46]"><OI className="size-5" /></span>
                    <ArrowUpRight className="size-5 text-[#6b6b76] group-hover:text-white" />
                  </div>
                  <div>
                    <h3 className="text-[19px] font-medium">{o.name}</h3>
                    <p className="mt-2 text-[15px] text-[#9a9aa6]">{o.summary}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
      <ClosingCta />
    </>
  );
}
