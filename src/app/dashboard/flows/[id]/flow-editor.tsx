"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, LayoutGrid, List, Plus, Trash2, Wand2, X } from "lucide-react";
import { attachTrigger, removeTrigger, saveCompact, saveFlow } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/native";
import { cn } from "@/lib/utils";
import type { StepType } from "@/lib/supabase/types";
import type { EditorStep } from "@/app/dashboard/actions";
import { DEFAULTS, STEP_LABELS, StepFields } from "./step-fields";
import { FlowCanvas, ICONS, autoLayout, type CanvasStep, type OtherTrigger, type TriggerInfo } from "./flow-canvas";
import { CompactEditor, draftPayload, draftSteps, draftWithSteps, fitsCompact, makeDraft, type Account, type Draft } from "./compact-editor";
import type { IgMedia } from "@/lib/meta/media";
import { mediaThumb } from "@/lib/meta/thumb";
import type { Trigger } from "@/lib/supabase/types";

const newId = () => crypto.randomUUID();

/** What each step in the bottom bar does, shown on hover. */
const STEP_HELP: Record<StepType, string> = {
  message: "Send a DM. Can include quick reply chips.",
  buttons: "A DM with buttons: open a link or continue the chat.",
  follow_gate: "Ask them to follow you before they get the next DM.",
  delay: "Wait a while before the next step.",
  add_tag: "Label this person in Contacts, like \"lead\".",
  capture_input: "Ask a question and save their answer, like an email.",
};

export function FlowEditor({
  flowId,
  initialName,
  initialSteps,
  triggers,
  mainTrigger,
  hasOtherTriggers,
  otherTriggers,
  media,
  mediaError,
  account,
  onDelete,
}: {
  flowId: string;
  initialName: string;
  initialSteps: EditorStep[];
  triggers: TriggerInfo[];
  /** The automation's trigger when it has just one. */
  mainTrigger: Trigger | null;
  hasOtherTriggers: boolean;
  otherTriggers: OtherTrigger[];
  media: IgMedia[];
  mediaError: string | null;
  account: Account;
  onDelete: () => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  // Every step gets an id up front (new ones too), so saving twice never duplicates.
  const [steps, setSteps] = useState<CanvasStep[]>(() => initialSteps.map((s) => ({ ...s, id: s.id ?? newId() })));
  const [view, setView] = useState<"canvas" | "list">(() =>
    !hasOtherTriggers && fitsCompact(initialSteps.map((st) => ({ ...st, id: st.id ?? "" }))) ? "list" : "canvas",
  );
  const [status, setStatus] = useState<{ error: string | null; saved?: boolean; dirty?: boolean }>({ error: null });
  // The compact form's state lives here, so switching views never loses it.
  const [draft, setDraftState] = useState<Draft>(() => makeDraft(initialName, initialSteps.map((st) => ({ ...st, id: st.id ?? "" })), mainTrigger));
  const [draftTouched, setDraftTouched] = useState(false);
  const setDraft = useCallback((fn: (d: Draft) => Draft) => {
    setDraftState(fn);
    setDraftTouched(true);
    setStatus({ error: null, dirty: true });
  }, []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const edit = (fn: (s: CanvasStep[]) => CanvasStep[]) => {
    setSteps(fn);
    setStatus({ error: null, dirty: true });
  };
  const update = (id: string, patch: Record<string, unknown>) =>
    edit((s) => s.map((st) => (st.id === id ? { ...st, content: { ...st.content, ...patch } } : st)));
  const move = (i: number, d: -1 | 1) =>
    edit((s) => {
      const next = [...s];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });
  const remove = (id: string) => {
    edit((s) => s.filter((st) => st.id !== id));
    setSelectedId(null);
  };

  const insertAfter = useCallback((index: number, type: StepType) => {
    const id = newId();
    setSteps((s) => {
      const anyPinned = s.some((st) => st.pos);
      const auto = autoLayout(s);
      const anchor = index >= 0 ? s[index].pos ?? auto[index] : { x: 0, y: 0 };
      const shift = 400;
      const step: CanvasStep = {
        id,
        type,
        content: structuredClone(DEFAULTS[type]),
        pos: anyPinned ? { x: anchor.x + shift, y: anchor.y } : null,
      };
      // Push later pinned steps right to make room.
      const rest = s.slice(index + 1).map((st) => (st.pos ? { ...st, pos: { x: st.pos.x + shift, y: st.pos.y } } : st));
      return [...s.slice(0, index + 1), step, ...rest];
    });
    setSelectedId(id);
    setStatus({ error: null, dirty: true });
  }, []);

  const onMove = useCallback((id: string, pos: { x: number; y: number }) => {
    setSteps((s) => s.map((st) => (st.id === id ? { ...st, pos } : st)));
    setStatus({ error: null, dirty: true });
  }, []);

  const leaving = useRef(false);
  // Ask before leaving with unsaved work.
  useEffect(() => {
    if (!status.dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!leaving.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status.dirty]);

  const compactOk = !hasOtherTriggers && fitsCompact(steps);
  // Long flows still set their one trigger in Compact, with the messages left to Node.
  const triggerOnly = !hasOtherTriggers && !compactOk;

  // The node view's trigger card reflects the compact form, saved or not.
  const canvasTriggers: TriggerInfo[] = (
    draftTouched && !hasOtherTriggers && draft.type
      ? [
          {
            id: draft.triggerId ?? "",
            name: null,
            type: draft.type,
            keywords:
              draft.type === "story_mention" || draft.type === "welcome" || (draft.anyWord && draft.type !== "dm_keyword")
                ? []
                : draft.keywordText.split(",").map((k) => k.trim()).filter(Boolean),
            is_active: draft.live,
            unsaved: status.dirty,
            post_id: draft.type === "comment_keyword" && !draft.anyPost ? draft.postId : null,
          },
        ]
      : triggers
  ).map((t) => {
    const m = t.post_id ? media.find((x) => x.id === t.post_id) : undefined;
    return { ...t, thumb: m ? mediaThumb(m) : undefined };
  });

  const switchView = (v: "canvas" | "list") => {
    if (v === view) return;
    if (v === "canvas" && compactOk) {
      // Show the compact work as nodes, keeping positions of steps already placed.
      setSteps((prev) => draftSteps(draft).map((st) => ({ ...st, pos: prev.find((p) => p.id === st.id)?.pos ?? null })));
    } else if (v === "list" && compactOk) {
      setDraftState((d) => draftWithSteps(d, steps));
    }
    setView(v);
  };

  /** Saves everything; true when it worked. */
  const persist = async (): Promise<boolean> => {
    // A one-trigger automation also saves its trigger (type, post, words, replies).
    if (compactOk && (draftTouched || mainTrigger)) {
      const built = draftPayload(draftWithSteps(draft, steps), name, draft.live);
      if ("error" in built) {
        setStatus({ error: built.error, dirty: true });
        return false;
      }
      const res = await saveCompact(flowId, built.input);
      if (!res.error) setDraftState((d) => ({ ...d, triggerId: res.triggerId ?? d.triggerId }));
      setStatus({ error: res.error, saved: !res.error, dirty: !!res.error });
      return !res.error;
    }
    const res = await saveFlow(flowId, name, steps);
    if (!res.error && triggerOnly && draftTouched) {
      const built = draftPayload(draft, name, draft.live, true);
      if ("error" in built) {
        setStatus({ error: built.error, dirty: true });
        return false;
      }
      const t = await saveCompact(flowId, built.input);
      if (!t.error) setDraftState((d) => ({ ...d, triggerId: t.triggerId ?? d.triggerId }));
      setStatus({ error: t.error, saved: !t.error, dirty: !!t.error });
      return !t.error;
    }
    setStatus({ error: res.error, saved: !res.error, dirty: !!res.error });
    return !res.error;
  };

  const saveStepsOnly = async () => {
    const res = await saveFlow(flowId, name, steps);
    if (res.error) setStatus({ error: res.error, dirty: true });
    return !res.error;
  };

  const save = () => start(async () => void (await persist()));

  // Using an existing trigger: save, point it here, then reload to show it.
  const useTrigger = (triggerId: string) =>
    start(async () => {
      if (status.dirty && !(await persist())) return;
      const res = await attachTrigger(triggerId, flowId);
      if (res.error) return setStatus({ error: res.error });
      leaving.current = true;
      window.location.reload();
    });

  // Taking a trigger off this automation: save, delete it, reload.
  const dropTrigger = (triggerId: string) =>
    start(async () => {
      if (status.dirty && !(await persist())) return;
      const res = await removeTrigger(triggerId);
      if (res.error) return setStatus({ error: res.error });
      leaving.current = true;
      window.location.reload();
    });

  const selectedIndex = steps.findIndex((s) => s.id === selectedId);
  const selected = selectedIndex >= 0 ? steps[selectedIndex] : null;

  const viewToggle = (dark: boolean) => (
    <div className={cn("flex rounded-lg border p-0.5", dark && "border-[#262d3a] bg-[#0b0e14]")}>
      {([["canvas", "Node", LayoutGrid], ["list", "Compact", List]] as const).map(([v, label, Icon]) => (
        <button
          key={v}
          type="button"
          onClick={() => switchView(v)}
          className={cn(
            "flex items-center gap-1.5 rounded-md px-3 py-1 text-sm",
            view === v ? (dark ? "bg-[#3b82f6] text-white" : "bg-foreground text-background") : dark ? "text-zinc-400 hover:text-white" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-4" /> {label}
        </button>
      ))}
    </div>
  );

  // Back to the list, saving first so nothing is lost.
  const goBack = () =>
    start(async () => {
      if (status.dirty && !(await persist())) return;
      leaving.current = true;
      window.location.href = "/dashboard/flows";
    });

  return (
    <div className="flex flex-col gap-4">
      {view === "list" && (
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Automation name"><Input value={name} onChange={(e) => { setName(e.target.value); setStatus({ error: null, dirty: true }); }} className="w-72" /></Field>
          {viewToggle(false)}
        </div>
        <div className="flex items-center gap-2">
          {status.error && <span className="text-sm text-red-600">{status.error}</span>}
          {status.saved && !pending && <span className="text-sm text-emerald-600">Saved</span>}
          {status.dirty && !pending && <span className="text-sm text-muted-foreground">Unsaved changes</span>}
          <form action={onDelete}><Button variant="outline" type="submit">Delete</Button></form>
        </div>
      </div>
      )}

      {view === "canvas" ? (
        <div className="dark fixed inset-0 z-40 flex overflow-hidden bg-[#0b0e14] text-foreground">
          <div className="relative flex-1">
            {/* Floating header inside the canvas. */}
            <div className="absolute top-4 left-4 z-10 flex items-center gap-2 rounded-2xl border border-[#232a36] bg-[#11151d] p-1.5 shadow-2xl">
              <button type="button" onClick={goBack} aria-label="Back to automations" title="Back to automations" className="flex size-9 items-center justify-center rounded-xl text-zinc-300 hover:bg-[#1c2230] hover:text-white">
                <ArrowLeft className="size-4" />
              </button>
              <input
                value={name}
                aria-label="Automation name"
                onChange={(e) => { setName(e.target.value); setStatus({ error: null, dirty: true }); }}
                className="h-9 w-60 rounded-lg border border-[#262d3a] bg-[#0b0e14] px-3 text-sm text-zinc-100 outline-none focus:border-[#3b82f6]"
              />
              {viewToggle(true)}
              {steps.some((s) => s.pos) && (
                <button type="button" onClick={() => edit((s) => s.map((st) => ({ ...st, pos: null })))} className="flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm text-zinc-300 hover:bg-[#1c2230] hover:text-white">
                  <Wand2 className="size-4" /> Tidy up
                </button>
              )}
            </div>
            <div className="absolute top-4 right-4 z-10 flex items-center gap-2 rounded-2xl border border-[#232a36] bg-[#11151d] p-1.5 shadow-2xl">
              {status.error && <span className="max-w-sm px-2 text-sm text-red-400">{status.error}</span>}
              {status.saved && !pending && <span className="px-2 text-sm text-emerald-400">Saved</span>}
              {status.dirty && !pending && <span className="px-2 text-sm text-zinc-400">Unsaved changes</span>}
              <form action={onDelete}>
                <button type="submit" className="h-9 rounded-lg px-3 text-sm text-zinc-300 hover:bg-[#1c2230] hover:text-white">Delete</button>
              </form>
              <button type="button" onClick={save} disabled={pending} className="h-9 rounded-lg bg-[#3b82f6] px-4 text-sm font-medium text-white hover:bg-[#2563eb]">
                {pending ? "Saving..." : "Save"}
              </button>
            </div>
            {/* Floating step bar, like the reference's bottom toolbar: adds a step at the end. */}
            <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-[#232a36] bg-[#11151d] p-1.5 shadow-2xl">
              <span className="flex h-10 items-center gap-1.5 rounded-xl bg-[#3b82f6] px-3 text-sm font-medium text-white"><Plus className="size-4" /> Add step</span>
              {(Object.keys(STEP_LABELS) as StepType[]).map((t) => {
                const Icon = ICONS[t];
                return (
                  <button
                    key={t}
                    type="button"
                    aria-label={`Add ${STEP_LABELS[t]}`}
                    onClick={() => insertAfter(steps.length - 1, t)}
                    className="group relative flex size-10 items-center justify-center rounded-xl text-zinc-400 hover:bg-[#1c2230] hover:text-white"
                  >
                    <Icon className="size-[18px]" />
                    <span className="pointer-events-none absolute bottom-full mb-3 hidden w-56 flex-col rounded-xl border border-[#262d3a] bg-[#11151d] px-3 py-2 text-left shadow-xl group-hover:flex">
                      <span className="text-sm text-zinc-100">{STEP_LABELS[t]}</span>
                      <span className="text-xs text-zinc-400">{STEP_HELP[t]}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <FlowCanvas
              flowId={flowId}
              onSetup={hasOtherTriggers ? undefined : () => switchView("list")}
              onRemove={dropTrigger}
              otherTriggers={otherTriggers}
              onUseTrigger={useTrigger}
              steps={steps}
              triggers={canvasTriggers}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onInsertAfter={insertAfter}
              onMove={onMove}
            />
          </div>
          {selected && (
            <aside className="flex w-[420px] shrink-0 flex-col border-l border-[#1c2230] bg-[#11151d]">
              <div className="flex items-center justify-between border-b border-[#1c2230] px-4 py-3">
                <span className="text-sm font-medium">{selectedIndex + 1}. {STEP_LABELS[selected.type]}</span>
                <div className="flex gap-1">
                  <Button size="icon-sm" variant="ghost" disabled={selectedIndex === 0} onClick={() => move(selectedIndex, -1)} aria-label="Move earlier"><ArrowUp /></Button>
                  <Button size="icon-sm" variant="ghost" disabled={selectedIndex === steps.length - 1} onClick={() => move(selectedIndex, 1)} aria-label="Move later"><ArrowDown /></Button>
                  <Button size="icon-sm" variant="ghost" onClick={() => remove(selected.id)} aria-label="Delete step"><Trash2 /></Button>
                  <Button size="icon-sm" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Close"><X /></Button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-4 [&_.md\:grid-cols-2]:grid-cols-1">
                <StepFields step={selected} onChange={(p) => update(selected.id, p)} />
              </div>
            </aside>
          )}
        </div>
      ) : compactOk || triggerOnly ? (
        <CompactEditor
          triggerOnly={triggerOnly}
          beforeSave={triggerOnly ? saveStepsOnly : undefined}
          steps={triggerOnly ? steps : undefined}
          onStepChange={update}
          flowId={flowId}
          name={name}
          draft={draft}
          setDraft={setDraft}
          media={media}
          mediaError={mediaError}
          account={account}
          onSaved={(d) => {
            if (triggerOnly) return setStatus({ error: null });
            setSteps((prev) => draftSteps(d).map((st) => ({ ...st, pos: prev.find((p) => p.id === st.id)?.pos ?? null })));
            setStatus({ error: null });
          }}
        />
      ) : (
        <div className="rounded-2xl border bg-[#f3f3f3] p-10 text-center">
          <p className="text-lg font-semibold">This flow has more than Compact can show</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Compact covers comment automations: an opening DM, then a DM with links. This one has other steps or triggers, so edit it in Node view.
          </p>
          <Button className="mt-4" onClick={() => switchView("canvas")}>Open Node view</Button>
        </div>
      )}
    </div>
  );
}
