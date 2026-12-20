"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Textarea } from "@/components/ui/native";

export function SettingsForm({ fallbackEnabled, fallbackMessage, sendsPerMinute }: { fallbackEnabled: boolean; fallbackMessage: string; sendsPerMinute: number }) {
  const [state, action, pending] = useActionState(saveSettings, { error: null });
  return (
    <form action={action} className="flex max-w-2xl flex-col gap-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="fallback_enabled" defaultChecked={fallbackEnabled} className="size-4" />
        Reply when no trigger matches a DM
      </label>
      <Field label="Fallback reply" hint="Sent when a DM matches no keyword, welcome or open question. Supports {first_name} and {username}.">
        <Textarea name="fallback_message" defaultValue={fallbackMessage} placeholder="Thanks for your message {first_name}! We'll get back to you soon." />
      </Field>
      <Field label="Max sends per minute" hint="Messages over this limit are retried a minute later.">
        <Input name="sends_per_minute" type="number" min={1} max={600} defaultValue={sendsPerMinute} className="w-40" />
      </Field>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <div><Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save settings"}</Button></div>
    </form>
  );
}
