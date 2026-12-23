import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Check, MessageCircle, RotateCcw } from "lucide-react";
import { getTemplate, templateCatalog } from "@/lib/flows/library";
import { FEATURES } from "@/lib/site/features";
import { Reveal } from "../../../_landing/parts";
import { ClosingCta, PageHero } from "../../../_landing/site";
import { FEATURE_ICON, STEP_ICON, TEMPLATE_ICON, TRIGGER_ICON } from "../../../_landing/icons";

const TRIGGER_NAME: Record<string, string> = {
  comment_keyword: "Comment on a post",
  dm_keyword: "DM with a word",
  story_reply: "Story reply",
  story_mention: "Story mention",
  welcome: "First DM",
};
const STEP_NAME: Record<string, string> = {
  message: "Message",
  buttons: "DM with buttons",
  follow_gate: "Follow gate",
  delay: "Wait",
  add_tag: "Add tag",
  capture_input: "Ask a question",
};

type C = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function generateStaticParams() {
  return templateCatalog.map((t) => ({ key: t.key }));
}

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }) {
  const t = getTemplate((await params).key);
  return t ? { title: `${t.name} · Instagram automation · TOKAA`, description: t.summary } : {};
}

/** One line under each step: what it says or does. */
function stepLine(type: string, c: C): string {
  if (type === "delay") return `Waits ${c.minutes ?? 10} minutes`;
  if (type === "add_tag") return `Tags them ${str(c.tag) || "in Contacts"}`;
  if (type === "capture_input") return str(c.prompt);
  return str(c.text);
}

export default async function AutomationPage({ params }: { params: Promise<{ key: string }> }) {
  const t = getTemplate((await params).key);
  if (!t) notFound();
  const values = Object.fromEntries(t.fields.map((f) => [f.key, f.value || (f.kind === "url" ? "https://your-link.com" : "")]));
  const built = t.build(values);
  const trigger = built.triggers[0];
  const Icon = TEMPLATE_ICON[t.icon];
  const features = FEATURES.filter((f) => f.automations?.includes(t.key));
  const others = templateCatalog.filter((x) => x.key !== t.key).slice(0, 3);
  const TrigIcon = TRIGGER_ICON[trigger.type] ?? MessageCircle;

  return (
    <>
      <PageHero eyebrow={t.category} title={t.name} intro={t.summary} back={["All automations", "/automations"]}>
        <div className="flex flex-wrap gap-3">
          <Link href="/dashboard/flows?tab=ready" className="btn btn-red">Use this automation</Link>
          <a href="#steps" className="btn btn-ghost">See the steps</a>
        </div>
      </PageHero>

      <section id="steps" className="scroll-mt-20 border-b border-[#1c1c22] py-24">
        <div className="wrap grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <Reveal>
            <p className="eyebrow mb-6">What happens</p>
            <div className="flex flex-col">
              <div className="stp on flex items-center gap-4 p-4">
                <span className="ic flex size-11 shrink-0 items-center justify-center rounded-lg"><TrigIcon className="size-5" /></span>
                <span className="flex-1">
                  <span className="block text-[16px]">{TRIGGER_NAME[trigger.type]}</span>
                  <span className="block text-[14px] text-[#9a9aa6]">{t.starts}{trigger.keywords.length > 0 && <> · word: <span className="mono text-white">{trigger.keywords.join(", ")}</span></>}</span>
                </span>
                <span className="mono rounded-md border border-[#2a2a32] px-2 py-1 text-[11px] text-[#9a9aa6]">START</span>
              </div>
              {built.steps.map((s, i) => {
                const SI = STEP_ICON[s.type] ?? MessageCircle;
                const last = i === built.steps.length - 1;
                return (
                  <div key={i} className="flex flex-col">
                    <span className="ml-[37px] h-4 w-px bg-[#2a2a32]" />
                    <div className="stp flex items-center gap-4 p-4">
                      <span className="ic flex size-11 shrink-0 items-center justify-center rounded-lg"><SI className="size-5" /></span>
                      <span className="flex-1">
                        <span className="block text-[16px]">{STEP_NAME[s.type]}</span>
                        <span className="line-clamp-2 block text-[14px] text-[#9a9aa6]">{stepLine(s.type, s.content)}</span>
                      </span>
                      <span className="mono rounded-md border border-[#2a2a32] px-2 py-1 text-[11px] text-[#9a9aa6]">{last ? "END" : "STEP"}</span>
                    </div>
                    {s.type === "follow_gate" && (
                      <div className="mt-2 ml-14 rounded-xl border border-dashed border-[#f00d46]/60 p-4 text-[14px]">
                        <p className="mono text-[12px] text-[#ff4d73]">If not following yet</p>
                        <p className="mt-1 text-[#c9c9d1]">{str(s.content.not_following_text)}</p>
                        <p className="mt-2 flex items-center gap-1.5 text-[#9a9aa6]"><RotateCcw className="size-3.5" /> Every tap checks again.</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {trigger.public_replies.length > 0 && (
              <p className="mt-6 text-[15px] text-[#9a9aa6]">Also replies under the comment with one of: {trigger.public_replies.map((r) => `"${r}"`).join(", ")}.</p>
            )}
          </Reveal>

          {/* A phone-style preview of the DMs. */}
          <Reveal delay={150} className="flex justify-center lg:justify-end">
            <div className="w-full max-w-[360px] rounded-[44px] border border-[#2a2a32] bg-[#0c0c10] p-3">
              <div className="flex min-h-[560px] flex-col rounded-[34px] bg-[#111114] px-4 pt-5 pb-4">
                <div className="mb-5 flex items-center gap-2.5 border-b border-white/10 pb-3">
                  <span className="flex size-8 items-center justify-center rounded-full bg-[#f00d46]"><Icon className="size-4" /></span>
                  <span className="text-[14px] font-medium">your.brand</span>
                  <span className="mono ml-auto text-[11px] text-[#6b6b76]">Instagram DM</span>
                </div>
                <div className="flex flex-col gap-3 text-[14px]">
                  <span className="max-w-[80%] self-end rounded-2xl bg-[#f00d46] px-3.5 py-2">
                    {trigger.type === "story_mention" ? "Mentioned you in their story" : trigger.type === "welcome" ? "Hi!" : trigger.keywords[0] ?? "🔥"}
                  </span>
                  {built.steps.filter((s) => ["message", "buttons", "follow_gate", "capture_input"].includes(s.type)).map((s, i) => {
                    const btns = s.type === "buttons" ? ((s.content.buttons as { title: string }[]) ?? []).map((b) => b.title) : s.type === "follow_gate" ? [str(s.content.button_title)] : [];
                    return (
                      <div key={i} className="max-w-[85%] rounded-2xl bg-[#232328] px-3.5 py-2.5">
                        <p className="whitespace-pre-line">{s.type === "capture_input" ? str(s.content.prompt) : str(s.content.text)}</p>
                        {btns.map((b) => <span key={b} className="mt-2 block rounded-lg bg-[#323238] py-2 text-center">{b}</span>)}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-b border-[#1c1c22] py-24">
        <div className="wrap grid gap-12 lg:grid-cols-2">
          <Reveal>
            <p className="eyebrow mb-6">What you can change</p>
            <ul className="overflow-hidden rounded-2xl border border-[#2a2a32]">
              {t.fields.map((f, i) => (
                <li key={f.key} className={`flex flex-col gap-1 p-5 ${i ? "border-t border-[#2a2a32]" : ""}`}>
                  <span className="flex items-center gap-2 text-[16px]"><Check className="size-4 text-[#ff4d73]" /> {f.label}</span>
                  <span className="pl-6 text-[14px] text-[#9a9aa6]">{f.value ? `Starts as: ${f.value}` : f.hint ?? "You add this."}</span>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={150}>
            <p className="eyebrow mb-6">Set it up</p>
            <ol className="flex flex-col gap-5">
              {[
                "Log in and connect your Instagram account.",
                `Open Automations, go to Ready-made and pick ${t.name}.`,
                "Change the word, the messages and the link.",
                "Click Go Live. It runs from the next comment or message.",
              ].map((s, i) => (
                <li key={s} className="flex gap-4">
                  <span className="mono flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#f00d46] text-[13px]">{i + 1}</span>
                  <span className="pt-1 text-[17px] text-[#c9c9d1]">{s}</span>
                </li>
              ))}
            </ol>
            {features.length > 0 && (
              <div className="mt-10 flex flex-wrap gap-2">
                {features.map((f) => {
                  const FI = FEATURE_ICON[f.icon];
                  return (
                    <Link key={f.slug} href={`/features/${f.slug}`} className="chip flex items-center gap-2 px-3 py-2 text-[14px] hover:border-[#f00d46]">
                      <FI className="size-4 text-[#ff4d73]" /> {f.name}
                    </Link>
                  );
                })}
              </div>
            )}
          </Reveal>
        </div>
      </section>

      <section className="border-b border-[#1c1c22] py-24">
        <div className="wrap">
          <p className="eyebrow mb-8">More automations</p>
          <div className="grid overflow-hidden rounded-2xl border border-[#2a2a32] md:grid-cols-3">
            {others.map((o) => {
              const OI = TEMPLATE_ICON[o.icon];
              return (
                <Link key={o.key} href={`/automations/${o.key}`} className="card-hover group -mr-px flex flex-col gap-6 border-r border-[#2a2a32] p-8">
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
