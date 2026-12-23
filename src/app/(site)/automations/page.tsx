import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { templateCatalog } from "@/lib/flows/library";
import { Reveal } from "../../_landing/parts";
import { ClosingCta, PageHero } from "../../_landing/site";
import { TEMPLATE_ICON } from "../../_landing/icons";

export const metadata = {
  title: "Ready-made Instagram automations · TOKAA",
  description: "Nine finished Instagram DM automations: comment for a link, follow to unlock, collect emails, giveaways and more.",
};

const GROUPS = ["Grow", "Sell", "Engage"] as const;
const GROUP_INTRO: Record<(typeof GROUPS)[number], string> = {
  Grow: "Turn comments into followers and leads.",
  Sell: "Send prices and booking links the moment someone asks.",
  Engage: "Answer stories and first messages so nobody waits.",
};

export default function AutomationsPage() {
  return (
    <>
      <PageHero
        eyebrow="Automations"
        title="Start from an automation that already works."
        intro="Each one is a finished set of steps. Change the word, the message or the link, and it is yours."
      >
        <Link href="/login" className="btn btn-red">Start for free</Link>
      </PageHero>
      {GROUPS.map((g) => {
        const list = templateCatalog.filter((t) => t.category === g);
        return (
          <section key={g} className="border-b border-[#1c1c22] py-24">
            <div className="wrap">
              <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="eyebrow mb-4">{g}</p>
                  <h2 className="text-[clamp(28px,3vw,40px)] font-medium tracking-[-0.03em]">{GROUP_INTRO[g]}</h2>
                </div>
                <span className="mono text-[13px] text-[#9a9aa6]">{list.length} automations</span>
              </Reveal>
              <div className="grid overflow-hidden rounded-2xl border border-[#2a2a32] md:grid-cols-2 lg:grid-cols-3">
                {list.map((t, i) => {
                  const Icon = TEMPLATE_ICON[t.icon];
                  return (
                    <Reveal key={t.key} delay={i * 100} className="-mr-px -mb-px border-r border-b border-[#2a2a32]">
                      <Link href={`/automations/${t.key}`} className="card-hover group flex h-full flex-col gap-10 p-8">
                        <div className="flex items-center justify-between">
                          <span className="flex size-11 items-center justify-center rounded-lg bg-[#f00d46]"><Icon className="size-5" /></span>
                          <ArrowUpRight className="size-5 text-[#6b6b76] transition-colors group-hover:text-white" />
                        </div>
                        <div>
                          <h3 className="text-[20px] font-medium">{t.name}</h3>
                          <p className="mt-2 text-[15px] leading-relaxed text-[#9a9aa6]">{t.summary}</p>
                          <p className="mono mt-5 text-[12px] text-[#6b6b76]">Starts with: {t.starts}</p>
                        </div>
                      </Link>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}
      <ClosingCta />
    </>
  );
}
