"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Select, Textarea } from "@/components/ui/native";
import type { Trigger } from "@/lib/supabase/types";
import type { IgMedia } from "@/lib/meta/media";
import { PostPicker } from "@/components/dashboard/post-picker";

const TYPES = [
  ["comment_keyword", "Comment keyword: someone comments a keyword on a post"],
  ["dm_keyword", "DM keyword: someone sends a DM with a keyword"],
  ["story_reply", "Story reply: someone replies to a story"],
  ["story_mention", "Story mention: someone mentions you in their story"],
  ["welcome", "Welcome: someone DMs you for the first time"],
] as const;

export function TriggerForm({
  trigger,
  defaultFlow,
  flows,
  media,
  mediaError,
  action,
}: {
  trigger: Trigger | null;
  defaultFlow?: string;
  media: IgMedia[];
  mediaError: string | null;
  flows: { id: string; name: string }[];
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });
  const [type, setType] = useState<string>(trigger?.type ?? "comment_keyword");
  const usesKeywords = type !== "welcome" && type !== "story_mention";

  return (
    <form action={formAction} className="flex max-w-2xl flex-col gap-4">
      <Field label="Name"><Input name="name" defaultValue={trigger?.name ?? ""} placeholder="Guide giveaway" /></Field>
      <Field label="When">
        <Select name="type" value={type} onChange={(e) => setType(e.target.value)}>
          {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </Field>
      {usesKeywords && (
        <>
          <Field label="Keywords" hint={type === "story_reply" ? "Comma separated. Leave empty to match every story reply." : "Comma separated, not case sensitive. Example: GUIDE, guide please"}>
            <Input name="keywords" defaultValue={trigger?.keywords.join(", ") ?? ""} placeholder="GUIDE" />
          </Field>
          <Field label="Match">
            <Select name="match_type" defaultValue={trigger?.match_type ?? "contains"}>
              <option value="contains">Message contains the keyword</option>
              <option value="exact">Message is exactly the keyword</option>
            </Select>
          </Field>
        </>
      )}
      {!usesKeywords && <input type="hidden" name="match_type" value="contains" />}
      {type === "comment_keyword" && (
        <>
          <Field label="Which post or reel">
            <PostPicker name="post_id" media={media} mediaError={mediaError} defaultValue={trigger?.post_id ?? null} />
          </Field>
          <Field label="Public replies (optional)" hint="One per line. A random one is posted under the comment. Supports {first_name} and {username}.">
            <Textarea name="public_replies" defaultValue={trigger?.public_replies.join("\n") ?? ""} placeholder={"Check your DMs!\nSent it to your inbox {first_name}"} />
          </Field>
        </>
      )}
      <Field label="Automation to start">
        <Select name="flow_id" defaultValue={trigger?.flow_id ?? defaultFlow ?? ""}>
          <option value="" disabled>Pick an automation</option>
          {flows.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </Select>
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={trigger?.is_active ?? true} className="size-4" /> Active
      </label>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <div><Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save trigger"}</Button></div>
    </form>
  );
}
