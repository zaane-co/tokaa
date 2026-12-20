"use client";

import { Plus, Trash2 } from "lucide-react";
import type { EditorStep } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Select, Textarea } from "@/components/ui/native";
import type { StepType } from "@/lib/supabase/types";

export const STEP_LABELS: Record<StepType, string> = {
  message: "Message",
  buttons: "Buttons",
  follow_gate: "Follow gate",
  delay: "Delay",
  add_tag: "Add tag",
  capture_input: "Ask a question",
};

export const DEFAULTS: Record<StepType, Record<string, unknown>> = {
  message: { text: "", quick_replies: [] },
  buttons: { text: "", buttons: [{ kind: "next", title: "Send it" }] },
  follow_gate: {
    text: "Follow me, then tap the button below.",
    button_title: "I've followed",
    not_following_text: "Looks like you haven't followed yet, tap again once you have.",
  },
  delay: { minutes: 10 },
  add_tag: { tag: "" },
  capture_input: { prompt: "What's your email?", field: "email", invalid_text: "That doesn't look right, please try again." },
};

export type Btn = { kind: "url" | "next"; title: string; url?: string };

export function StepFields({ step, onChange }: { step: EditorStep; onChange: (patch: Record<string, unknown>) => void }) {
  const c = step.content as Record<string, unknown>;
  const str = (k: string) => (c[k] as string | undefined) ?? "";

  switch (step.type) {
    case "message":
      return (
        <div className="flex flex-col gap-3">
          <Field label="Text"><Textarea value={str("text")} onChange={(e) => onChange({ text: e.target.value })} /></Field>
          <Field label="Quick replies (optional)" hint="Comma separated, max 13, 20 characters each. Tapping any one continues the flow.">
            <Input
              value={((c.quick_replies as string[]) ?? []).join(", ")}
              onChange={(e) => onChange({ quick_replies: e.target.value.split(",").map((s) => s.trimStart()) })}
              onBlur={(e) => onChange({ quick_replies: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
            />
          </Field>
        </div>
      );
    case "buttons": {
      const buttons = (c.buttons as Btn[]) ?? [];
      const setBtn = (i: number, patch: Partial<Btn>) => onChange({ buttons: buttons.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
      return (
        <div className="flex flex-col gap-3">
          <Field label="Text"><Textarea value={str("text")} onChange={(e) => onChange({ text: e.target.value })} /></Field>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Image URL (optional)" hint="With an image it's sent as a card; text becomes the card title (80 characters).">
              <Input value={str("image_url")} onChange={(e) => onChange({ image_url: e.target.value })} />
            </Field>
            <Field label="Card subtitle (optional)"><Input value={str("subtitle")} onChange={(e) => onChange({ subtitle: e.target.value })} /></Field>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Buttons (1 to 3)</span>
            {buttons.map((b, i) => (
              <div key={i} className="flex flex-wrap gap-2">
                <Select value={b.kind} onChange={(e) => setBtn(i, { kind: e.target.value as Btn["kind"] })} className="w-44">
                  <option value="next">Continue the flow</option>
                  <option value="url">Open a link</option>
                </Select>
                <Input value={b.title} onChange={(e) => setBtn(i, { title: e.target.value })} placeholder="Button title" className="w-48" />
                {b.kind === "url" && <Input value={b.url ?? ""} onChange={(e) => setBtn(i, { url: e.target.value })} placeholder="https://" className="min-w-60 flex-1" />}
                <Button size="icon" variant="ghost" onClick={() => onChange({ buttons: buttons.filter((_, j) => j !== i) })} aria-label="Remove button"><Trash2 /></Button>
              </div>
            ))}
            {buttons.length < 3 && (
              <div><Button size="sm" variant="outline" onClick={() => onChange({ buttons: [...buttons, { kind: "url", title: "", url: "" }] })}><Plus /> Add button</Button></div>
            )}
          </div>
        </div>
      );
    }
    case "follow_gate":
      return (
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Message"><Textarea value={str("text")} onChange={(e) => onChange({ text: e.target.value })} /></Field>
          <Field label="If not following yet"><Textarea value={str("not_following_text")} onChange={(e) => onChange({ not_following_text: e.target.value })} /></Field>
          <Field label="Button title"><Input value={str("button_title")} onChange={(e) => onChange({ button_title: e.target.value })} /></Field>
        </div>
      );
    case "delay":
      return (
        <Field label="Wait (minutes)" hint="The next step is sent after this, if the 24-hour window is still open.">
          <Input type="number" min={1} value={String(c.minutes ?? 10)} onChange={(e) => onChange({ minutes: Number(e.target.value) })} className="w-40" />
        </Field>
      );
    case "add_tag":
      return <Field label="Tag"><Input value={str("tag")} onChange={(e) => onChange({ tag: e.target.value })} placeholder="guide-requested" className="w-72" /></Field>;
    case "capture_input":
      return (
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Question"><Textarea value={str("prompt")} onChange={(e) => onChange({ prompt: e.target.value })} /></Field>
          <Field label="Save the answer to" hint="email, phone and name are checked and saved on the contact; any other name is saved as a custom field.">
            <Input value={str("field")} onChange={(e) => onChange({ field: e.target.value })} placeholder="email" />
          </Field>
          <Field label="If the answer is invalid"><Input value={str("invalid_text")} onChange={(e) => onChange({ invalid_text: e.target.value })} /></Field>
          <Field label="Reply after saving (optional)"><Input value={str("then_text")} onChange={(e) => onChange({ then_text: e.target.value })} placeholder="Thanks {first_name}!" /></Field>
        </div>
      );
  }
}
