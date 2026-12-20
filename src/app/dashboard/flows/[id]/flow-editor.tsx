"use client";

import { useCallback, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, LayoutGrid, List, Plus, Trash2, Wand2, X } from "lucide-react";
import { saveFlow } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Select } from "@/components/ui/native";
import { cn } from "@/lib/utils";
import type { StepType } from "@/lib/supabase/types";
import type { EditorStep } from "@/app/dashboard/actions";
import { DEFAULTS, STEP_LABELS, StepFields } from "./step-fields";
import { FlowCanvas, ICONS, autoLayout, type CanvasStep, type TriggerInfo } from "./flow-canvas";

const newId = () => crypto.randomUUID();

export function FlowEditor({
  flowId,
  initialName,
  initialSteps,
  triggers,
  onDelete,
}: {
  flowId: string;
  initialName: string;
  initialSteps: EditorStep[];
  triggers: TriggerInfo[];
  onDelete: () => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  // Every step gets an id up front (new ones too), so saving twice never duplicates.
  const [steps, setSteps] = useState<CanvasStep[]>(() => initialSteps.map((s) => ({ ...s, id: s.id ?? newId() })));
  const [view, setView] = useState<"canvas" | "list">("canvas");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addType, setAddType] = useState<StepType>("message");
  const [status, setStatus] = useState<{ error: string | null; saved?: boolean; dirty?: boolean }>({ error: null });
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

  const save = () =>
    start(async () => {
      const res = await saveFlow(flowId, name, steps);
      setStatus({ error: res.error, saved: !res.error });
    });

  const selectedIndex = steps.findIndex((s) => s.id === selectedId);
  const selected = selectedIndex >= 0 ? steps[selectedIndex] : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Flow name"><Input value={name} onChange={(e) => { setName(e.target.value); setStatus({ error: null, dirty: true }); }} className="w-72" /></Field>
          <div className="flex rounded-lg border p-0.5">
            {([["canvas", "Node", LayoutGrid], ["list", "Compact", List]] as const).map(([v, label, Icon]) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn("flex items-center gap-1.5 rounded-md px-3 py-1 text-sm", view === v ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
          {view === "canvas" && steps.some((s) => s.pos) && (
            <Button variant="outline" onClick={() => edit((s) => s.map((st) => ({ ...st, pos: null })))}>
              <Wand2 /> Tidy up
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {status.error && <span className="text-sm text-red-600">{status.error}</span>}
          {status.saved && !pending && <span className="text-sm text-emerald-600">Saved</span>}
          {status.dirty && !pending && <span className="text-sm text-muted-foreground">Unsaved changes</span>}
          <form action={onDelete}><Button variant="outline" type="submit">Delete flow</Button></form>
          <Button onClick={save} disabled={pending}>{pending ? "Saving..." : "Save flow"}</Button>
        </div>
      </div>

      {view === "canvas" ? (
        <div className="dark flex h-[calc(100vh-230px)] min-h-[520px] overflow-hidden rounded-2xl border border-[#1c2230] bg-[#0b0e14] text-foreground">
          <div className="relative flex-1">
            {/* Floating step bar, like the reference's bottom toolbar: adds a step at the end. */}
            <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-[#232a36] bg-[#11151d] p-1.5 shadow-2xl">
              <span className="flex size-10 items-center justify-center rounded-xl bg-[#3b82f6] text-white"><Plus className="size-5" /></span>
              {(Object.keys(STEP_LABELS) as StepType[]).map((t) => {
                const Icon = ICONS[t];
                return (
                  <button
                    key={t}
                    type="button"
                    title={`Add ${STEP_LABELS[t]}`}
                    aria-label={`Add ${STEP_LABELS[t]}`}
                    onClick={() => insertAfter(steps.length - 1, t)}
                    className="flex size-10 items-center justify-center rounded-xl text-zinc-400 hover:bg-[#1c2230] hover:text-white"
                  >
                    <Icon className="size-[18px]" />
                  </button>
                );
              })}
            </div>
            <FlowCanvas
              steps={steps}
              triggers={triggers}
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
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Steps run top to bottom and pause at buttons, follow gates, questions and delays. Text supports {"{first_name}"}, {"{name}"}, {"{username}"}, {"{email}"}.
            For comment triggers, make the first step a Buttons step: Instagram allows one private reply per comment, and the button tap lets the flow continue.
          </p>
          <ol className="flex flex-col gap-3">
            {steps.map((step, i) => (
              <li key={step.id} className="rounded-xl border p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-medium">{i + 1}. {STEP_LABELS[step.type]}</span>
                  <div className="flex gap-1">
                    <Button size="icon-sm" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp /></Button>
                    <Button size="icon-sm" variant="ghost" disabled={i === steps.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown /></Button>
                    <Button size="icon-sm" variant="ghost" onClick={() => remove(step.id)} aria-label="Remove step"><Trash2 /></Button>
                  </div>
                </div>
                <StepFields step={step} onChange={(p) => update(step.id, p)} />
              </li>
            ))}
          </ol>
          <div className="flex items-center gap-2">
            <Select value={addType} onChange={(e) => setAddType(e.target.value as StepType)} className="w-48">
              {Object.entries(STEP_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
            <Button variant="outline" onClick={() => insertAfter(steps.length - 1, addType)}>
              <Plus /> Add step
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
