import { z } from "zod";

/**
 * Lenient schemas for Instagram webhook payloads (Instagram Login), based on
 * https://developers.facebook.com/documentation/instagram-platform/webhooks/examples
 * Unknown keys are kept: Meta adds fields over time and we store raw anyway.
 */

const idObj = z.looseObject({ id: z.string() });

export const commentValueSchema = z.looseObject({
  // Instagram Login examples use `id`; the login-specific example uses `comment_id`.
  id: z.string().optional(),
  comment_id: z.string().optional(),
  parent_id: z.string().optional(),
  text: z.string().optional(),
  from: z.looseObject({ id: z.string(), username: z.string().optional() }).optional(),
  media: z
    .looseObject({
      id: z.string(),
      media_product_type: z.string().optional(),
      original_media_id: z.string().optional(),
      ad_id: z.string().optional(),
    })
    .optional(),
});

export const changeSchema = z.looseObject({
  field: z.string(),
  value: z.unknown(),
});

const attachmentSchema = z.looseObject({
  type: z.string(),
  payload: z.looseObject({ url: z.string().optional() }).optional(),
});

export const messageSchema = z.looseObject({
  mid: z.string().optional(),
  text: z.string().optional(),
  is_echo: z.boolean().optional(),
  is_self: z.boolean().optional(),
  is_deleted: z.boolean().optional(),
  is_unsupported: z.boolean().optional(),
  quick_reply: z.looseObject({ payload: z.string() }).optional(),
  reply_to: z
    .looseObject({
      mid: z.string().optional(),
      story: z.looseObject({ id: z.string().optional(), url: z.string().optional() }).optional(),
    })
    .optional(),
  attachments: z.array(attachmentSchema).optional(),
});

export const postbackSchema = z.looseObject({
  mid: z.string().optional(),
  title: z.string().optional(),
  payload: z.string().optional(),
});

export const messagingSchema = z.looseObject({
  sender: idObj,
  recipient: idObj,
  timestamp: z.number().optional(),
  message: messageSchema.optional(),
  postback: postbackSchema.optional(),
});

export const entrySchema = z.looseObject({
  id: z.string(),
  time: z.number().optional(),
  changes: z.array(changeSchema).optional(),
  messaging: z.array(z.unknown()).optional(),
  // One doc example puts field/value directly on the entry.
  field: z.string().optional(),
  value: z.unknown().optional(),
});

export const webhookPayloadSchema = z.looseObject({
  object: z.string(),
  entry: z.array(entrySchema),
});

export type WebhookPayload = z.infer<typeof webhookPayloadSchema>;
export type WebhookEntry = z.infer<typeof entrySchema>;
