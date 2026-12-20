import { z } from "zod";
import type { StepType } from "@/lib/supabase/types";

/** Content of each flow step type, validated on save and before running. */

const text = z.string().trim().min(1).max(1000);

export const messageContent = z.object({
  text,
  // Tapping any quick reply moves to the next step.
  quick_replies: z.array(z.string().trim().min(1).max(20)).max(13).default([]),
});

export const buttonsContent = z.object({
  text: z.string().trim().min(1).max(640),
  // With an image the message is sent as a card (generic template).
  image_url: z.url().optional().or(z.literal("").transform(() => undefined)),
  subtitle: z.string().trim().max(80).optional(),
  buttons: z
    .array(
      z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("url"), title: z.string().trim().min(1).max(20), url: z.url() }),
        // "next": continue the flow when tapped.
        z.object({ kind: z.literal("next"), title: z.string().trim().min(1).max(20) }),
      ]),
    )
    .min(1)
    .max(3),
});

export const followGateContent = z.object({
  text: z.string().trim().min(1).max(640).default("Follow me, then tap the button below."),
  button_title: z.string().trim().min(1).max(20).default("I've followed"),
  not_following_text: z
    .string()
    .trim()
    .min(1)
    .max(640)
    .default("Looks like you haven't followed yet, tap again once you have."),
});

export const delayContent = z.object({ minutes: z.coerce.number().int().min(1).max(60 * 24 * 7) });

export const addTagContent = z.object({ tag: z.string().trim().min(1).max(50) });

export const captureInputContent = z.object({
  prompt: text,
  field: z.string().trim().regex(/^[a-z][a-z0-9_]{0,39}$/, "lowercase letters, numbers, underscores"),
  invalid_text: z.string().trim().max(640).default("That doesn't look right, please try again."),
  then_text: z.string().trim().max(1000).optional(),
});

export const stepSchemas = {
  message: messageContent,
  buttons: buttonsContent,
  follow_gate: followGateContent,
  delay: delayContent,
  add_tag: addTagContent,
  capture_input: captureInputContent,
} satisfies Record<StepType, z.ZodType>;

export type StepContent = {
  message: z.infer<typeof messageContent>;
  buttons: z.infer<typeof buttonsContent>;
  follow_gate: z.infer<typeof followGateContent>;
  delay: z.infer<typeof delayContent>;
  add_tag: z.infer<typeof addTagContent>;
  capture_input: z.infer<typeof captureInputContent>;
};
