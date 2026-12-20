"use client";

import { useEffect, useState } from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  NodeToolbar,
  Position,
  ReactFlow,
  useNodesState,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Clock, ExternalLink, MessageSquare, MousePointerClick, Plus, Tag, TextCursorInput, UserCheck, Zap, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { STEP_LABELS, type Btn } from "./step-fields";
import type { EditorStep } from "@/app/dashboard/actions";
import type { StepType } from "@/lib/supabase/types";

export type CanvasStep = EditorStep & { id: string };
export type TriggerInfo = { name: string | null; type: string; keywords: string[]; is_active: boolean };

const ICONS: Record<StepType, typeof MessageSquare> = {
  message: MessageSquare,
  buttons: MousePointerClick,
  follow_gate: UserCheck,
  delay: Clock,
  add_tag: Tag,
  capture_input: TextCursorInput,
};

const TRIGGER_TEXT: Record<string, string> = {
  comment_keyword: "Comment contains",
  dm_keyword: "DM contains",
  story_reply: "Story reply",
  story_mention: "Story mention",
  welcome: "First DM from someone new",
};

const NODE_WIDTH = 288;
const GAP = 90;

type StepNodeData = {
  step: CanvasStep;
  index: number;
  selected: boolean;
  onAdd: (type: StepType) => void;
};
type TriggerNodeData = { triggers: TriggerInfo[]; onAdd: (type: StepType) => void; empty: boolean };

/** Rough node height, used for auto layout before React Flow measures. */
function estimateHeight(step: CanvasStep): number {
  const c = step.content;
  let h = 96;
  if (step.type === "buttons") h += ((c.buttons as Btn[]) ?? []).length * 30 + (c.image_url ? 24 : 0);
  if (step.type === "message" && ((c.quick_replies as string[]) ?? []).filter(Boolean).length) h += 34;
  if (step.type === "follow_gate") h += 30;
  return h;
}

export function autoLayout(steps: CanvasStep[]): { x: number; y: number }[] {
  let y = 170;
  return steps.map((s) => {
    const pos = { x: 0, y };
    y += estimateHeight(s) + GAP;
    return pos;
  });
}

function edgeLabel(step: CanvasStep): string {
  const c = step.content;
  switch (step.type) {
    case "message":
      return ((c.quick_replies as string[]) ?? []).filter(Boolean).length ? "Taps a quick reply" : "Then";
    case "buttons": {
      const next = ((c.buttons as Btn[]) ?? []).filter((b) => b.kind === "next").map((b) => b.title || "button");
      return next.length ? `Taps: ${next.join(" / ")}` : "Then";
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
      return `${c.prompt ?? ""}  (saves to ${c.field || "?"})`;
    case "delay":
      return `Wait ${c.minutes ?? "?"} minutes`;
    case "add_tag":
      return c.tag ? `Add tag "${c.tag}"` : "Add a tag";
  }
}

function AddMenu({ nodeId, onAdd, label }: { nodeId: string; onAdd: (t: StepType) => void; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="nodrag flex justify-center">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="flex size-6 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm hover:text-foreground"
        aria-label={label}
        title={label}
      >
        <Plus className="size-3.5" />
      </button>
      {/* NodeToolbar renders above every node, so the menu is never hidden. */}
      <NodeToolbar nodeId={nodeId} isVisible={open} position={Position.Bottom} offset={6}>
        <div className="nodrag flex w-44 flex-col rounded-lg border bg-background p-1 shadow-md">
          {(Object.keys(STEP_LABELS) as StepType[]).map((t) => {
            const Icon = ICONS[t];
            return (
              <button
                key={t}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  onAdd(t);
                }}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
              >
                <Icon className="size-4" /> {STEP_LABELS[t]}
              </button>
            );
          })}
        </div>
      </NodeToolbar>
    </div>
  );
}

function StepNode({ id, data }: NodeProps<Node<StepNodeData>>) {
  const { step, index, selected } = data;
  const Icon = ICONS[step.type];
  const c = step.content;
  const text = preview(step);
  return (
    <div className="flex flex-col items-center gap-2" style={{ width: NODE_WIDTH }}>
      <div
        className={cn(
          "w-full cursor-pointer rounded-xl border bg-background p-3 text-left shadow-sm transition-shadow hover:shadow-md",
          selected && "border-foreground ring-2 ring-foreground",
        )}
      >
        <Handle type="target" position={Position.Top} className="!size-2 !bg-zinc-400" />
        <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span className="flex size-6 items-center justify-center rounded-md bg-foreground text-background">
            <Icon className="size-3.5" />
          </span>
          {index + 1}. {STEP_LABELS[step.type]}
        </div>
        {text ? <p className="line-clamp-3 text-sm whitespace-pre-line">{text}</p> : <p className="text-sm text-red-600">Empty, click to edit</p>}
        {step.type === "buttons" && (
          <div className="mt-2 flex flex-col gap-1">
            {c.image_url ? <span className="text-xs text-muted-foreground">Card with image</span> : null}
            {((c.buttons as Btn[]) ?? []).map((b, i) => (
              <span key={i} className="flex items-center justify-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium">
                {b.kind === "url" ? <ExternalLink className="size-3" /> : <ArrowRight className="size-3" />}
                {b.title || "Untitled button"}
              </span>
            ))}
          </div>
        )}
        {step.type === "message" && ((c.quick_replies as string[]) ?? []).filter(Boolean).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {((c.quick_replies as string[]) ?? []).filter(Boolean).map((q, i) => (
              <span key={i} className="rounded-full border px-2 py-0.5 text-xs">{q}</span>
            ))}
          </div>
        )}
        {step.type === "follow_gate" && (
          <div className="mt-2 flex flex-col gap-1">
            <span className="flex items-center justify-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium">
              <ArrowRight className="size-3" /> {String(c.button_title || "I've followed")}
            </span>
            <span className="text-xs text-muted-foreground">Not following yet: asks again and waits</span>
          </div>
        )}
        <Handle type="source" position={Position.Bottom} className="!size-2 !bg-zinc-400" />
      </div>
      <AddMenu nodeId={id} onAdd={data.onAdd} label="Add a step after this one" />
    </div>
  );
}

function TriggerNode({ id, data }: NodeProps<Node<TriggerNodeData>>) {
  return (
    <div className="flex flex-col items-center gap-2" style={{ width: NODE_WIDTH }}>
      <div className="w-full rounded-xl border-2 border-dashed bg-background p-3">
        <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span className="flex size-6 items-center justify-center rounded-md bg-emerald-600 text-white">
            <Zap className="size-3.5" />
          </span>
          Starts when
        </div>
        {data.triggers.length === 0 ? (
          <p className="text-sm text-muted-foreground">No trigger starts this flow yet. Add one in Triggers.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {data.triggers.map((t, i) => (
              <li key={i} className={cn(!t.is_active && "text-muted-foreground line-through")}>
                {TRIGGER_TEXT[t.type] ?? t.type}
                {t.keywords.length > 0 && <>: <strong>{t.keywords.join(", ")}</strong></>}
              </li>
            ))}
          </ul>
        )}
        <Handle type="source" position={Position.Bottom} className="!size-2 !bg-zinc-400" />
      </div>
      {data.empty && <AddMenu nodeId={id} onAdd={data.onAdd} label="Add the first step" />}
    </div>
  );
}

const nodeTypes = { step: StepNode, trigger: TriggerNode };

export function FlowCanvas({
  steps,
  triggers,
  selectedId,
  onSelect,
  onInsertAfter,
  onMove,
}: {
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
        data: { triggers, empty: steps.length === 0, onAdd: (t: StepType) => onInsertAfter(-1, t) },
        draggable: false,
        selectable: false,
      },
      ...steps.map((s, i) => ({
        id: s.id,
        type: "step",
        position: s.pos ?? auto[i],
        data: { step: s, index: i, selected: s.id === selectedId, onAdd: (t: StepType) => onInsertAfter(i, t) },
      })),
    ];
    // Keep React Flow's measured sizes so nodes don't flicker on every edit.
    setNodes((prev) => built.map((n) => ({ ...n, measured: prev.find((p) => p.id === n.id)?.measured })));
  }, [steps, triggers, selectedId, onInsertAfter, setNodes]);

  const edges: Edge[] = [];
  const chain = ["trigger", ...steps.map((s) => s.id)];
  for (let i = 0; i < chain.length - 1; i++) {
    edges.push({
      id: `e-${chain[i]}-${chain[i + 1]}`,
      source: chain[i],
      target: chain[i + 1],
      type: "smoothstep",
      label: i === 0 ? "Start" : edgeLabel(steps[i - 1]),
      labelBgPadding: [6, 3],
      labelBgBorderRadius: 6,
      labelStyle: { fontSize: 11, fontWeight: 500 },
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
      selectable: false,
    });
  }

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onNodeDragStop={(_, node) => node.id !== "trigger" && onMove(node.id, node.position)}
      onNodeClick={(_, node) => onSelect(node.id === "trigger" ? null : node.id)}
      onPaneClick={() => onSelect(null)}
      nodesConnectable={false}
      fitView
      // Open readable, focused on the start of the flow; scroll to see the rest.
      fitViewOptions={{ padding: 0.15, maxZoom: 1, minZoom: 0.9, nodes: nodes.slice(0, 4).map((n) => ({ id: n.id })) }}
      panOnScroll
      zoomOnScroll={false}
      zoomOnPinch
      minZoom={0.3}
    >
      <Background gap={20} />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}
