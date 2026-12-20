import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronLeft, Clock, Flame, Link2, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require";
import { db } from "@/lib/supabase/admin";
import { linkButton } from "@/components/ui/native";
import { createStarter, saveAccountFor, skipStarter } from "@/app/setup/actions";
import { ChoiceForm } from "./choice-form";

function Bubble({ children, me }: { children: React.ReactNode; me?: boolean }) {
  return (
  <span className={`inline-block rounded-2xl px-4 py-2 text-sm shadow-sm ${me ? "bg-zinc-900 text-white" : "bg-white text-zinc-900"}`}>{children}</span>
  );
}
function Pill({ children }: { children: React.ReactNode }) {
  return (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-800">
    <Link2 className="size-3.5" /> {children}
  </span>
  );
}

const STEPS = [
  "Open the Instagram app on your phone",
  "Go to Menu, then Settings and privacy, then Messages and story replies",
  "Open Message controls, then Connected tools",
  'Turn on "Allow access to messages"',
];

export default async function SetupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string; warn?: string; error?: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const { step, warn, error } = await searchParams;
  const { data: account } = await db()
    .from("connected_accounts")
    .select("id, username, name, profile_picture_url, account_for")
    .eq("id", id)
    .maybeSingle();
  if (!account) notFound();
  const second = step === "2";

  if (step === "3") {
    const cards = [
      {
        kind: "comments" as const,
        tag: "Most used",
        title: "Send a DM with your link every time someone comments a keyword on your post",
        cta: "Send a link from comments",
        preview: (
          <div className="flex flex-col gap-3">
            <div><Bubble>link please! 🙌</Bubble> <span className="text-xs text-zinc-500">comment</span></div>
            <div className="flex flex-col items-end gap-2"><Bubble me>Here it is 👇</Bubble><Pill>Open link</Pill></div>
          </div>
        ),
      },
      {
        kind: "dms" as const,
        tag: "Boosts engagement",
        title: "Send custom replies when people DM you a specific keyword",
        cta: "Respond to your DMs",
        preview: (
          <div className="flex flex-col gap-3">
            <div><Bubble>COURSE</Bubble> <span className="text-xs text-zinc-500">DM</span></div>
            <div className="flex flex-col items-end gap-2"><Bubble me>Here you go ✨</Bubble><div className="flex gap-2"><Pill>Link 1</Pill><Pill>Link 2</Pill></div></div>
          </div>
        ),
      },
    ];
    return (
      <div className="flex min-h-screen flex-1 flex-col bg-zinc-100 px-6 py-8">
        <div className="flex items-center justify-between">
          <span className="text-xl font-bold tracking-tight">TOKAA</span>
          <form action={skipStarter.bind(null, id)}>
            <button type="submit" className="text-sm font-medium text-zinc-700 hover:text-zinc-950">Look around first</button>
          </form>
        </div>
        <div className="mx-auto my-auto w-full max-w-5xl py-12 text-center">
          <p className="text-zinc-600">@{account.username} is ready</p>
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">Pick a first automation</h1>
          <div className="mt-12 grid gap-6 text-left md:grid-cols-2">
            {cards.map((c) => (
              <form key={c.kind} action={createStarter.bind(null, id, c.kind)} className="flex flex-col rounded-2xl bg-white p-6 shadow-sm">
                <p className="text-sm text-zinc-500">{c.tag}</p>
                <p className="mt-1 text-lg font-semibold leading-snug">{c.title}</p>
                <div className="mt-6 rounded-xl border bg-zinc-50 bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] [background-size:16px_16px] p-6">{c.preview}</div>
                <Button type="submit" size="lg" className="mt-6 self-start">{c.cta}</Button>
              </form>
            ))}
          </div>
          <div className="mt-12 flex flex-wrap justify-center gap-8 text-left text-sm text-zinc-700">
            <span className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-lg bg-white"><Flame className="size-5" /></span>Most used automations</span>
            <span className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-lg bg-white"><Clock className="size-5" /></span>Set up in 3 minutes</span>
            <span className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-lg bg-white"><PenLine className="size-5" /></span>Starts paused, turn on when ready</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-2">
      <section className="flex flex-col bg-zinc-100 px-10 py-10 lg:px-20">
        <span className="text-xl font-bold tracking-tight">TOKAA</span>
        <div className="my-auto py-12">
          <div className="relative mb-10 inline-block">
            {account.profile_picture_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={account.profile_picture_url} alt="" className="size-28 rounded-full object-cover ring-4 ring-white" />
            ) : (
              <div className="size-28 rounded-full bg-zinc-300 ring-4 ring-white" />
            )}
            <span className="absolute -right-1 -bottom-1 flex size-10 items-center justify-center rounded-full bg-emerald-600 text-white ring-4 ring-zinc-100">
              <Check className="size-5" strokeWidth={3} />
            </span>
          </div>
          <h1 className="text-5xl leading-tight font-extrabold tracking-tight">
            {second ? "One setting and you're all set" : "Your Instagram is connected!"}
          </h1>
          <p className="mt-4 text-lg text-zinc-600">@{account.username ?? "instagram"} is linked to TOKAA.</p>
        </div>
        {second && (
          <Link href={`/setup/${id}`} className="inline-flex items-center gap-1 text-sm font-medium text-zinc-700 hover:text-zinc-950">
            <ChevronLeft className="size-4" /> Back
          </Link>
        )}
      </section>

      <section className="flex flex-col px-10 py-10 lg:px-20">
        {!second ? (
          <>
            <div className="mt-auto mb-10">
              <h2 className="text-3xl font-bold tracking-tight">Who is this account for?</h2>
              <p className="mt-2 text-zinc-600">So you can tell your own businesses and client accounts apart.</p>
              {error && <p className="mt-3 text-sm text-red-600">Pick one option to continue.</p>}
            </div>
            <div className="mb-auto flex flex-col">
              <ChoiceForm action={saveAccountFor.bind(null, id)} initial={account.account_for} />
            </div>
          </>
        ) : (
          <>
            <div className="my-auto">
              <h2 className="text-3xl font-bold tracking-tight">Turn on message access</h2>
              <p className="mt-2 text-zinc-600">
                Instagram only lets TOKAA read and send DMs when this is on. Comments work without it, DMs do not.
              </p>
              <ol className="mt-10 space-y-6">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex items-start gap-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-sm font-semibold text-white">{i + 1}</span>
                    <span className="pt-1.5 font-medium">{s}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex justify-end pt-10">
              <Link href={`/setup/${id}?step=3${warn ? "&warn=webhooks" : ""}`} className={linkButton({ size: "lg" })}>It&apos;s ready!</Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
