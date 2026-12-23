"use client";

import { useEffect, useState } from "react";
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  EdgeLabelRenderer,
  Handle,
  NodeToolbar,
  Position,
  ReactFlow,
  getBezierPath,
  useNodesState,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowRight, Clock, ExternalLink, Maximize2, MessageSquare, Minus, MousePointerClick, Plus, RotateCcw, Tag, TextCursorInput, UserCheck, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { STEP_LABELS, type Btn } from "./step-fields";
import type { EditorStep } from "@/app/dashboard/actions";
import type { StepType } from "@/lib/supabase/types";

export type CanvasStep = EditorStep & { id: string };
export type OtherTrigger = { id: string; type: string; keywords: string[]; is_active: boolean; flowName: string | null };

export type TriggerInfo = { id: string; name: string | null; type: string; keywords: string[]; is_active: boolean; unsaved?: boolean; post_id?: string | null; thumb?: string };

export const ICONS: Record<StepType, typeof MessageSquare> = {
  message: MessageSquare,
  buttons: MousePointerClick,
  follow_gate: UserCheck,
  delay: Clock,
  add_tag: Tag,
  capture_input: TextCursorInput,
};

/** Solid dot colour per step type, shown before the node title. */
const DOT: Record<StepType, string> = {
  message: "bg-sky-400",
  buttons: "bg-blue-500",
  follow_gate: "bg-orange-400",
  delay: "bg-yellow-300",
  add_tag: "bg-emerald-400",
  capture_input: "bg-violet-400",
};

const TRIGGER_TEXT: Record<string, string> = {
  comment_keyword: "Comment contains",
  dm_keyword: "DM contains",
  story_reply: "Story reply",
  story_mention: "Story mention",
  welcome: "First DM from someone new",
};

const NODE_WIDTH = 280;
const GAP_X = 120;
const LINK = "#3b82f6";

type StepNodeData = { step: CanvasStep; index: number; selected: boolean; last: boolean; onAdd: (type: StepType) => void };
type TriggerNodeData = { triggers: TriggerInfo[]; flowId: string; onSetup?: () => void; onRemove: (id: string) => void; others: OtherTrigger[]; onUse: (id: string) => void; onAdd: (type: StepType) => void; empty: boolean };

/** Left to right, with a gentle stagger so the links curve like the reference. */
export function autoLayout(steps: CanvasStep[]): { x: number; y: number }[] {
  return steps.map((_, i) => ({ x: (i + 1) * (NODE_WIDTH + GAP_X), y: i % 2 === 0 ? 60 : -40 }));
}

function edgeLabel(step: CanvasStep): string {
  const c = step.content;
  switch (step.type) {
    case "message":
      return ((c.quick_replies as string[]) ?? []).filter(Boolean).length ? "Taps a quick reply" : "Then";
    case "buttons": {
      const next = ((c.buttons as Btn[]) ?? []).filter((b) => b.kind === "next").map((b) => b.title || "button");
      return next.length ? `Taps ${next.join(" / ")}` : "Then";
    }
    case "follow_gate":
      return "When they follow";
    case "delay":
      return `After ${c.minutes ?? "?"} min`;
    case "capture_input":
      return "After they answer";
    default:
      return "Then";
  }
}

function preview(step: CanvasStep): string {
  const c = step.content;
  switch (step.type) {
    case "message":
    case "buttons":
    case "follow_gate":
      return String(c.text ?? "");
    case "capture_input":
      return String(c.prompt ?? "");
    case "delay":
      return `Wait ${c.minutes ?? "?"} minutes`;
    case "add_tag":
      return c.tag ? `Add tag "${c.tag}"` : "";
  }
}

function StepMenu({ onPick }: { onPick: (t: StepType) => void }) {
  return (
    <div className="nodrag nopan flex w-48 flex-col rounded-xl border border-[#262d3a] bg-[#11151d] p-1 shadow-xl">
      {(Object.keys(STEP_LABELS) as StepType[]).map((t) => {
        const Icon = ICONS[t];
        return (
          <button
            key={t}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPick(t);
            }}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-zinc-200 hover:bg-[#1c2230]"
          >
            <span className={cn("size-1.5 rounded-full", DOT[t])} />
            <Icon className="size-4 text-zinc-400" /> {STEP_LABELS[t]}
          </button>
        );
      })}
    </div>
  );
}

const plusBtn =
  "nodrag nopan flex size-6 items-center justify-center rounded-full border border-[#2b3342] bg-[#141922] text-zinc-300 shadow hover:border-[#3b82f6] hover:bg-[#3b82f6] hover:text-white";

/** Hover the right port of the last node to reveal a + that adds the next step. */
function EndPlus({ nodeId, onAdd, always }: { nodeId: string; onAdd: (t: StepType) => void; always?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={cn("absolute top-1/2 -right-12 flex -translate-y-1/2 items-center transition-opacity", always || open ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
        <span className="h-px w-5 bg-[#3b82f6]" />
        <button type="button" aria-label="Add the next step" className={plusBtn} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>
          <Plus className="size-3.5" />
        </button>
      </div>
      <NodeToolbar nodeId={nodeId} isVisible={open} position={Position.Right} offset={56}>
        <StepMenu onPick={(t) => { setOpen(false); onAdd(t); }} />
      </NodeToolbar>
    </>
  );
}

const port = "!size-2.5 !border-2 !border-[#0b0e14] !bg-white";
const card = "group relative rounded-2xl border bg-[#151a23] p-1.5 text-left shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-colors";

function StepNode({ id, data }: NodeProps<Node<StepNodeData>>) {
  const { step, index, selected } = data;
  const c = step.content;
  const text = preview(step);
  return (
    <div className={cn(card, "cursor-pointer", selected ? "border-[#3b82f6]" : "border-[#232a36] hover:border-[#334055]")} style={{ width: NODE_WIDTH }}>
      <Handle type="target" position={Position.Left} className={port} />
      <div className="flex items-center gap-2 px-3 pt-2 pb-2.5">
        <span className={cn("size-1.5 rounded-full", DOT[step.type])} />
        <span className="text-sm text-zinc-100">{STEP_LABELS[step.type]}</span>
        <span className="ml-auto text-[11px] text-zinc-500">#{index + 1}</span>
      </div>
      <div className="rounded-xl bg-[#1b212c] p-3">
        {step.type === "delay" || step.type === "add_tag" ? null : (
          <p className="mb-1 text-[11px] text-zinc-500">{step.type === "capture_input" ? `Question, saves to ${c.field || "?"}` : "Message"}</p>
        )}
        {text ? (
          <p className="line-clamp-4 text-[13px] leading-relaxed whitespace-pre-line text-zinc-200">{text}</p>
        ) : (
          <p className="text-[13px] text-orange-400">Empty, click to edit</p>
        )}
        {step.type === "buttons" && (
          <div className="mt-2.5 flex flex-col gap-1.5">
            {c.image_url ? <span className="text-[11px] text-zinc-500">Card with image</span> : null}
            {((c.buttons as Btn[]) ?? []).map((b, i) => (
              <span key={i} className="flex items-center justify-between rounded-lg bg-[#232a36] px-3 py-1.5 text-xs text-zinc-200">
                {b.title || "Untitled button"}
                {b.kind === "url" ? <ExternalLink className="size-3 text-zinc-400" /> : <ArrowRight className="size-3 text-[#3b82f6]" />}
              </span>
            ))}
          </div>
        )}
        {step.type === "message" && ((c.quick_replies as string[]) ?? []).filter(Boolean).length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {((c.quick_replies as string[]) ?? []).filter(Boolean).map((q, i) => (
              <span key={i} className="rounded-full bg-[#232a36] px-2.5 py-0.5 text-xs text-zinc-200">{q}</span>
            ))}
          </div>
        )}
        {step.type === "follow_gate" && (
          <span className="mt-2.5 flex items-center justify-between rounded-lg bg-[#232a36] px-3 py-1.5 text-xs text-zinc-200">
            {String(c.button_title || "I've followed")} <ArrowRight className="size-3 text-[#3b82f6]" />
          </span>
        )}
      </div>
      <Handle type="source" position={Position.Right} className={port} />
      {step.type === "follow_gate" && <Handle id="nf" type="source" position={Position.Bottom} className={port} />}
      {data.last && <EndPlus nodeId={id} onAdd={data.onAdd} />}
    </div>
  );
}

function AddTrigger({ id, data }: { id: string; data: TriggerNodeData }) {
  const [open, setOpen] = useState(false);
  const item = "flex w-full flex-col items-start rounded-lg px-3 py-2 text-left hover:bg-[#1c2230]";
  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className="nodrag flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#2b3342] py-2 text-xs text-zinc-400 hover:border-[#3b82f6] hover:text-white"
      >
        <Plus className="size-3.5" /> Add trigger
      </button>
      <NodeToolbar nodeId={id} isVisible={open} position={Position.Bottom} align="start" offset={8}>
        <div className="nodrag nopan flex max-h-80 w-80 flex-col overflow-y-auto rounded-xl border border-[#262d3a] bg-[#11151d] p-1 shadow-xl">
          {data.others.length > 0 && <p className="px-3 pt-2 pb-1 text-[11px] text-zinc-500">Use an existing trigger</p>}
          {data.others.map((t) => (
            <button key={t.id} type="button" className={item} onClick={(e) => { e.stopPropagation(); setOpen(false); data.onUse(t.id); }}>
              <span className="text-sm text-zinc-100">
                {TRIGGER_TEXT[t.type] ?? t.type}{t.keywords.length ? `: ${t.keywords.join(", ")}` : ""}
              </span>
              <span className="text-[11px] text-zinc-500">
                {t.flowName ? `Moves it from "${t.flowName}"` : "Not used by any automation"}{t.is_active ? "" : " · off"}
              </span>
            </button>
          ))}
          {data.others.length > 0 && data.onSetup && data.triggers.length === 0 && <span className="my-1 h-px bg-[#262d3a]" />}
          {data.onSetup && data.triggers.length === 0 && (
            <button type="button" className={item} onClick={(e) => { e.stopPropagation(); setOpen(false); data.onSetup?.(); }}>
              <span className="flex items-center gap-1.5 text-sm text-zinc-100"><Plus className="size-3.5" /> Set up a new trigger</span>
              <span className="text-[11px] text-zinc-500">Opens Compact, where you pick what starts it</span>
            </button>
          )}
        </div>
      </NodeToolbar>
    </>
  );
}

function TriggerNode({ id, data }: NodeProps<Node<TriggerNodeData>>) {
  return (
    <div className={cn(card, "border-[#232a36]")} style={{ width: NODE_WIDTH }}>
      <div className="flex items-center gap-2.5 px-3 pt-2.5 pb-3">
        <span className="flex size-8 items-center justify-center rounded-lg bg-[#3b82f6] text-white">
          <Zap className="size-4" />
        </span>
        <div>
          <p className="text-sm text-zinc-100">When this happens</p>
          <p className="text-[11px] text-zinc-500">Starts the automation</p>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        {data.triggers.length === 0 ? (
          <p className="rounded-xl bg-[#1b212c] p-3 text-[13px] text-zinc-400">Nothing starts this yet. Add a trigger below.</p>
        ) : (
          data.triggers.map((t, i) => (
            <div key={i} className="rounded-xl bg-[#1b212c] px-3 py-2.5">
              <p className="flex text-[11px] text-zinc-500">
                {TRIGGER_TEXT[t.type] ?? t.type}{t.unsaved ? " · not saved" : !t.is_active ? " · off" : ""}
                {data.triggers.length === 1 && data.onSetup ? (
                  <button type="button" onClick={(e) => { e.stopPropagation(); data.onSetup?.(); }} className="nodrag ml-auto text-[#60a5fa] hover:underline">Edit</button>
                ) : data.triggers.length > 1 && t.id ? (
                  <button type="button" onClick={(e) => { e.stopPropagation(); data.onRemove(t.id); }} className="nodrag ml-auto text-[#f87171] hover:underline">Remove</button>
                ) : null}
              </p>
              <p className={cn("text-[13px] text-zinc-100", !t.is_active && "text-zinc-500")}>{t.keywords.length ? t.keywords.join(", ") : "Anything"}</p>
              {t.type === "comment_keyword" && (
                <div className="mt-2 flex items-center gap-2 text-[11px] text-zinc-400">
                  {t.thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element -- Instagram CDN thumbnail
                    <img src={t.thumb} alt="" className="h-10 w-8 rounded-md object-cover" />
                  ) : null}
                  {t.post_id ? "On this post" : "On any post or reel"}
                </div>
              )}
            </div>
          ))
        )}
        <AddTrigger id={id} data={data} />
      </div>
      <Handle type="source" position={Position.Right} className={port} />
      {data.empty && <EndPlus nodeId={id} onAdd={data.onAdd} always />}
    </div>
  );
}

type LinkData = { label: string; onInsert: (t: StepType) => void };

/** Curved blue link with a + in the middle that inserts a step there. */
function LinkEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data }: EdgeProps<Edge<LinkData>>) {
  const [open, setOpen] = useState(false);
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  return (
    <>
      <BaseEdge id={id} path={path} style={{ stroke: LINK, strokeWidth: 1.5 }} />
      <EdgeLabelRenderer>
        <div className="nodrag nopan absolute flex flex-col items-center gap-1" style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)`, pointerEvents: "all", zIndex: open ? 1000 : undefined }}>
          <span className="rounded-md bg-[#0b0e14] px-1.5 text-[10px] text-zinc-400">{data?.label}</span>
          <button type="button" aria-label="Insert a step here" className={plusBtn} onClick={() => setOpen((o) => !o)}>
            <Plus className="size-3.5" />
          </button>
          {open && data && (
            <div className="absolute top-full mt-2">
              <StepMenu onPick={(t) => { setOpen(false); data.onInsert(t); }} />
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

type NotFollowingData = { step: CanvasStep; selected: boolean };

/** The follow gate's other branch: what people get while they don't follow yet. Click to edit it on the gate. */
function NotFollowingNode({ data }: NodeProps<Node<NotFollowingData>>) {
  const c = data.step.content;
  return (
    <div className={cn(card, "cursor-pointer", data.selected ? "border-[#3b82f6]" : "border-[#232a36] hover:border-[#334055]")} style={{ width: NODE_WIDTH }}>
      <Handle type="target" position={Position.Top} className={port} />
      <div className="flex items-center gap-2 px-3 pt-2 pb-2.5">
        <span className="size-1.5 rounded-full bg-[#F00D46]" />
        <span className="text-sm text-zinc-100">If not following yet</span>
      </div>
      <div className="rounded-xl bg-[#1b212c] p-3">
        <p className="mb-1 text-[11px] text-zinc-500">Message</p>
        <p className="line-clamp-4 text-[13px] leading-relaxed whitespace-pre-line text-zinc-200">
          {String(c.not_following_text || "Looks like you haven't followed yet, tap again once you have.")}
        </p>
        <span className="mt-2.5 flex items-center justify-between rounded-lg bg-[#232a36] px-3 py-1.5 text-xs text-zinc-200">
          {String(c.button_title || "I've followed")} <RotateCcw className="size-3 text-[#3b82f6]" />
        </span>
        <p className="mt-2 text-[11px] text-zinc-500">Every tap checks again. Once they follow, the next steps run.</p>
      </div>
    </div>
  );
}

/** Plain labelled link with no insert button (for the not-following branch). */
function BranchEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data }: EdgeProps<Edge<{ label: string }>>) {
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  return (
    <>
      <BaseEdge id={id} path={path} style={{ stroke: "#F00D46", strokeWidth: 1.5, strokeDasharray: "5 4" }} />
      <EdgeLabelRenderer>
        <span className="nodrag nopan absolute rounded-md bg-[#0b0e14] px-1.5 text-[10px] text-zinc-400" style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)` }}>
          {data?.label}
        </span>
      </EdgeLabelRenderer>
    </>
  );
}

const nodeTypes = { step: StepNode, trigger: TriggerNode, notFollowing: NotFollowingNode };
const edgeTypes = { link: LinkEdge, branch: BranchEdge };
const NF = "::not-following";

function ZoomPill() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const b = "flex size-9 items-center justify-center rounded-xl text-zinc-300 hover:bg-[#1c2230] hover:text-white";
  return (
    <div className="absolute right-4 bottom-5 z-10 flex gap-1 rounded-2xl border border-[#232a36] bg-[#11151d] p-1">
      <button type="button" className={b} onClick={() => zoomOut()} aria-label="Zoom out"><Minus className="size-4" /></button>
      <button type="button" className={b} onClick={() => zoomIn()} aria-label="Zoom in"><Plus className="size-4" /></button>
      <button type="button" className={b} onClick={() => fitView({ padding: 0.2 })} aria-label="Fit to screen"><Maximize2 className="size-4" /></button>
    </div>
  );
}

export function FlowCanvas({
  flowId,
  steps,
  triggers,
  selectedId,
  onSelect,
  onSetup,
  onRemove,
  otherTriggers,
  onUseTrigger,
  onInsertAfter,
  onMove,
}: {
  flowId: string;
  /** Opens Compact to set up or edit the trigger; absent when the flow is too long for Compact. */
  onSetup?: () => void;
  onRemove: (id: string) => void;
  otherTriggers: OtherTrigger[];
  onUseTrigger: (id: string) => void;
  steps: CanvasStep[];
  triggers: TriggerInfo[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** index -1 = before the first step. */
  onInsertAfter: (index: number, type: StepType) => void;
  onMove: (id: string, pos: { x: number; y: number }) => void;
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);

  useEffect(() => {
    const auto = autoLayout(steps);
    const built: Node[] = [
      {
        id: "trigger",
        type: "trigger",
        position: { x: 0, y: 0 },
        data: { triggers, flowId, onSetup, onRemove, others: otherTriggers, onUse: onUseTrigger, empty: steps.length === 0, onAdd: (t: StepType) => onInsertAfter(-1, t) },
        draggable: false,
        selectable: false,
      },
      ...steps.map((s, i) => ({
        id: s.id,
        type: "step",
        position: s.pos ?? auto[i],
        data: { step: s, index: i, selected: s.id === selectedId, last: i === steps.length - 1, onAdd: (t: StepType) => onInsertAfter(i, t) },
      })),
      // Each follow gate shows its "not following yet" branch below it.
      ...steps.flatMap((s, i) =>
        s.type === "follow_gate"
          ? [{ id: s.id + NF, type: "notFollowing", position: { x: (s.pos ?? auto[i]).x, y: (s.pos ?? auto[i]).y + 300 }, draggable: false, data: { step: s, selected: s.id === selectedId } }]
          : [],
      ),
    ];
    // Keep React Flow's measured sizes so nodes don't flicker on every edit.
    setNodes((prev) => built.map((n) => ({ ...n, measured: prev.find((p) => p.id === n.id)?.measured })));
  }, [flowId, onSetup, onRemove, otherTriggers, onUseTrigger, steps, triggers, selectedId, onInsertAfter, setNodes]);

  const chain = ["trigger", ...steps.map((s) => s.id)];
  const edges: Edge[] = chain.slice(0, -1).map((src, i): Edge => ({
    id: `e-${src}-${chain[i + 1]}`,
    source: src,
    target: chain[i + 1],
    type: "link",
    selectable: false,
    data: { label: i === 0 ? "Start" : edgeLabel(steps[i - 1]), onInsert: (t: StepType) => onInsertAfter(i - 1, t) },
  }));
  for (const s of steps.filter((st) => st.type === "follow_gate")) {
    edges.push({ id: `nf-${s.id}`, source: s.id, sourceHandle: "nf", target: s.id + NF, type: "branch", selectable: false, data: { label: "Not following yet" } });
  }

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onNodeDragStop={(_, node) => node.id !== "trigger" && !node.id.endsWith(NF) && onMove(node.id, node.position)}
      onNodeClick={(_, node) => onSelect(node.id === "trigger" ? null : node.id.replace(NF, ""))}
      onPaneClick={() => onSelect(null)}
      nodesConnectable={false}
      fitView
      fitViewOptions={{ padding: 0.2, maxZoom: 1, nodes: nodes.slice(0, 4).map((n) => ({ id: n.id })) }}
      panOnScroll
      zoomOnScroll={false}
      zoomOnPinch
      minZoom={0.3}
      proOptions={{ hideAttribution: true }}
      style={{ background: "radial-gradient(1200px 600px at 30% 0%, #101a2e 0%, #0b0e14 60%)" }}
    >
      <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#1f2a3d" bgColor="transparent" />
      <ZoomPill />
    </ReactFlow>
  );
}
