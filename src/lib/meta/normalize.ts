import {
  commentValueSchema,
  messagingSchema,
  type WebhookEntry,
} from "@/lib/meta/webhook-schema";

/**
 * Turns one webhook entry into flat, typed events the rest of the app uses.
 * Every event carries a `key` used for idempotency (one comment ID or one
 * message ID is handled exactly once per account).
 */

export type CommentEvent = {
  kind: "comment";
  key: string;
  commentId: string;
  parentId: string | null;
  fromId: string;
  fromUsername: string | null;
  text: string;
  mediaId: string | null;
  /** For comments on boosted posts: the organic post's ID. */
  originalMediaId: string | null;
  mediaProductType: string | null;
  /** The connected account commented itself (must never trigger, or we loop). */
  isOwn: boolean;
};

export type MessageEvent = {
  kind: "message";
  key: string;
  mid: string;
  senderId: string;
  timestamp: number | null;
  text: string | null;
  quickReplyPayload: string | null;
  /** Set when the user replied to one of the account's stories. */
  storyReply: { id: string | null; url: string | null } | null;
  attachments: { type: string; url: string | null }[];
};

export type StoryMentionEvent = {
  kind: "story_mention";
  key: string;
  mid: string;
  senderId: string;
  timestamp: number | null;
  storyUrl: string | null;
};

export type PostbackEvent = {
  kind: "postback";
  key: string;
  mid: string | null;
  senderId: string;
  timestamp: number | null;
  title: string | null;
  payload: string;
};

export type SkippedEvent = { kind: "skipped"; reason: string; field?: string };

export type NormalizedEvent = CommentEvent | MessageEvent | StoryMentionEvent | PostbackEvent | SkippedEvent;

export function normalizeEntry(entry: WebhookEntry): NormalizedEvent[] {
  const events: NormalizedEvent[] = [];
  const accountIgId = entry.id;

  const changes = entry.changes ?? (entry.field ? [{ field: entry.field, value: entry.value }] : []);
  for (const change of changes) {
    if (change.field === "comments" || change.field === "live_comments") {
      events.push(normalizeComment(change.value, accountIgId));
    } else {
      events.push({ kind: "skipped", reason: "unhandled change field", field: change.field });
    }
  }

  for (const item of entry.messaging ?? []) {
    events.push(normalizeMessaging(item, accountIgId));
  }

  return events;
}

function normalizeComment(value: unknown, accountIgId: string): NormalizedEvent {
  const parsed = commentValueSchema.safeParse(value);
  if (!parsed.success) return { kind: "skipped", reason: "malformed comment payload" };
  const v = parsed.data;
  const commentId = v.id ?? v.comment_id;
  if (!commentId || !v.from?.id) return { kind: "skipped", reason: "comment without id or author" };

  return {
    kind: "comment",
    key: `comment:${commentId}`,
    commentId,
    parentId: v.parent_id ?? null,
    fromId: v.from.id,
    fromUsername: v.from.username ?? null,
    text: v.text ?? "",
    mediaId: v.media?.id ?? null,
    originalMediaId: v.media?.original_media_id ?? null,
    mediaProductType: v.media?.media_product_type ?? null,
    isOwn: v.from.id === accountIgId,
  };
}

function normalizeMessaging(item: unknown, accountIgId: string): NormalizedEvent {
  const parsed = messagingSchema.safeParse(item);
  if (!parsed.success) return { kind: "skipped", reason: "malformed messaging payload" };
  const m = parsed.data;
  const senderId = m.sender.id;
  const timestamp = m.timestamp ?? null;

  if (m.postback) {
    if (senderId === accountIgId) return { kind: "skipped", reason: "postback from own account" };
    const payload = m.postback.payload ?? "";
    return {
      kind: "postback",
      key: m.postback.mid ? `postback:${m.postback.mid}` : `postback:${senderId}:${timestamp}:${payload}`,
      mid: m.postback.mid ?? null,
      senderId,
      timestamp,
      title: m.postback.title ?? null,
      payload,
    };
  }

  if (m.message) {
    const msg = m.message;
    // Echoes are copies of messages the account (or this app) sent.
    if (msg.is_echo || senderId === accountIgId) return { kind: "skipped", reason: "echo of own message" };
    if (msg.is_deleted) return { kind: "skipped", reason: "message deleted" };
    if (!msg.mid) return { kind: "skipped", reason: "message without mid" };

    const attachments = (msg.attachments ?? []).map((a) => ({ type: a.type, url: a.payload?.url ?? null }));
    const mention = attachments.find((a) => a.type === "story_mention");
    if (mention) {
      return {
        kind: "story_mention",
        key: `message:${msg.mid}`,
        mid: msg.mid,
        senderId,
        timestamp,
        storyUrl: mention.url,
      };
    }

    const story = msg.reply_to?.story;
    return {
      kind: "message",
      key: `message:${msg.mid}`,
      mid: msg.mid,
      senderId,
      timestamp,
      text: msg.text ?? null,
      quickReplyPayload: msg.quick_reply?.payload ?? null,
      storyReply: story ? { id: story.id ?? null, url: story.url ?? null } : null,
      attachments,
    };
  }

  return { kind: "skipped", reason: "unhandled messaging event (reaction, read, edit, referral)" };
}
