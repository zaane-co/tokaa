import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { FEATURES } from "@/lib/site/features";
import { Reveal } from "../../_landing/parts";
import { ClosingCta, PageHero } from "../../_landing/site";
import { FEATURE_ICON } from "../../_landing/icons";

export const metadata = {
  title: "Features · TOKAA",
  description: "Follow gate, content scheduler, Compact and Node editors, replies under the post, an activity log and contacts.",
};

export default function FeaturesPage() {
  return (
    <>
      <PageHero
        eyebrow="Features"
        title="Everything a DM funnel needs. Nothing it doesn't."
        intro="TOKAA answers every comment in seconds, day or night, so no lead waits and no follower gets missed."
      />
      <section className="border-b border-[#1c1c22] py-24">
        <div className="wrap grid overflow-hidden rounded-2xl border border-[#2a2a32] md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => {
            const Icon = FEATURE_ICON[f.icon];
            return (
              <Reveal key={f.slug} delay={(i % 3) * 100} className="-mr-px -mb-px border-r border-b border-[#2a2a32]">
                <Link href={`/features/${f.slug}`} className="card-hover group flex h-full flex-col gap-14 p-8">
                  <div className="flex items-center justify-between">
                    <span className="flex size-11 items-center justify-center rounded-lg bg-[#f00d46]"><Icon className="size-5" /></span>
                    <ArrowUpRight className="size-5 text-[#6b6b76] transition-colors group-hover:text-white" />
                  </div>
                  <div>
                    <h2 className="text-[22px] font-medium">{f.name}</h2>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#9a9aa6]">{f.summary}</p>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>
      <ClosingCta />
    </>
  );
}
