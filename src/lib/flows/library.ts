import type { StepType, TriggerType } from "@/lib/supabase/types";

/**
 * Ready-made automations. Each one asks for a few fields (a link, a keyword,
 * the wording) and builds a normal automation: its steps and its triggers.
 * Anything built here can be edited later in Compact or Node.
 */

export type TemplateField = {
  key: string;
  label: string;
  kind: "text" | "textarea" | "url" | "keyword";
  value: string; // the starting value shown in the form
  hint?: string;
  max?: number;
};

export type TemplateCategory = "Grow" | "Sell" | "Engage";

export type TemplateMeta = {
  key: string;
  name: string;
  summary: string; // one line on the card
  category: TemplateCategory;
  icon: "link" | "tag" | "wave" | "reply" | "mention" | "lock" | "gift" | "calendar" | "mail";
  starts: string; // plain words: what starts it
  fields: TemplateField[];
};

type BuiltStep = { type: StepType; content: Record<string, unknown> };
type BuiltTrigger = { type: TriggerType; keywords: string[]; public_replies: string[] };

type Template = TemplateMeta & {
  build: (v: Record<string, string>) => { steps: BuiltStep[]; triggers: BuiltTrigger[] };
};

const REPLIES = ["Sent! Check your DMs", "Just sent it to your DMs", "Check your inbox"];

const words = (s: string) =>
  s
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);

const TEMPLATES: Template[] = [
  {
    key: "comment-link",
    name: "Comment for a link",
    summary: "Someone comments a word on any post or reel and gets your link in their DMs.",
    category: "Grow",
    icon: "link",
    starts: "A comment with your word",
    fields: [
      { key: "keyword", label: "Word people comment", kind: "keyword", value: "LINK", hint: "Separate several words with commas." },
      { key: "text", label: "DM message", kind: "textarea", value: "Hey {first_name}! Here's the link you asked for.", max: 640 },
      { key: "button", label: "Button text", kind: "text", value: "Open link", max: 20 },
      { key: "url", label: "Link", kind: "url", value: "" },
    ],
    build: (v) => ({
      triggers: [{ type: "comment_keyword", keywords: words(v.keyword), public_replies: REPLIES }],
      steps: [{ type: "buttons", content: { text: v.text, buttons: [{ kind: "url", title: v.button, url: v.url }] } }],
    }),
  },
  {
    key: "price-list",
    name: "Price list on request",
    summary: "Anyone who comments or DMs a word gets your price list.",
    category: "Sell",
    icon: "tag",
    starts: "A comment or DM with your word",
    fields: [
      { key: "keyword", label: "Word people send", kind: "keyword", value: "PRICE", hint: "Works in comments and in DMs." },
      { key: "text", label: "DM message", kind: "textarea", value: "Hi {first_name}! Here's our price list. Reply here if you have any questions.", max: 640 },
      { key: "button", label: "Button text", kind: "text", value: "See prices", max: 20 },
      { key: "url", label: "Price list link", kind: "url", value: "" },
    ],
    build: (v) => ({
      triggers: [
        { type: "comment_keyword", keywords: words(v.keyword), public_replies: REPLIES },
        { type: "dm_keyword", keywords: words(v.keyword), public_replies: [] },
      ],
      steps: [{ type: "buttons", content: { text: v.text, buttons: [{ kind: "url", title: v.button, url: v.url }] } }],
    }),
  },
  {
    key: "book-call",
    name: "Book a call",
    summary: "A word in a comment or DM sends your booking link.",
    category: "Sell",
    icon: "calendar",
    starts: "A comment or DM with your word",
    fields: [
      { key: "keyword", label: "Word people send", kind: "keyword", value: "BOOK" },
      { key: "text", label: "DM message", kind: "textarea", value: "Hi {first_name}! Pick a time that suits you and we'll talk soon.", max: 640 },
      { key: "button", label: "Button text", kind: "text", value: "Book a call", max: 20 },
      { key: "url", label: "Booking link", kind: "url", value: "", hint: "Calendly, Cal.com, Google Calendar or your own page." },
    ],
    build: (v) => ({
      triggers: [
        { type: "comment_keyword", keywords: words(v.keyword), public_replies: REPLIES },
        { type: "dm_keyword", keywords: words(v.keyword), public_replies: [] },
      ],
      steps: [{ type: "buttons", content: { text: v.text, buttons: [{ kind: "url", title: v.button, url: v.url }] } }],
    }),
  },
  {
    key: "follow-unlock",
    name: "Follow to unlock",
    summary: "Commenters must follow you before they get the link. Grows followers with every post.",
    category: "Grow",
    icon: "lock",
    starts: "A comment with your word",
    fields: [
      { key: "keyword", label: "Word people comment", kind: "keyword", value: "FREE" },
      { key: "gate", label: "Ask them to follow", kind: "textarea", value: "Follow me first, then tap the button below to get it.", max: 640 },
      { key: "gate_button", label: "Follow button text", kind: "text", value: "I've followed", max: 20 },
      { key: "not_following", label: "If not following yet", kind: "textarea", value: "Looks like you haven't followed yet. Follow me, then tap again.", max: 640 },
      { key: "text", label: "DM after they follow", kind: "textarea", value: "Thanks for following, {first_name}! Here it is.", max: 640 },
      { key: "button", label: "Button text", kind: "text", value: "Get it", max: 20 },
      { key: "url", label: "Link", kind: "url", value: "" },
    ],
    build: (v) => ({
      triggers: [{ type: "comment_keyword", keywords: words(v.keyword), public_replies: REPLIES }],
      steps: [
        { type: "follow_gate", content: { text: v.gate, button_title: v.gate_button, not_following_text: v.not_following } },
        { type: "buttons", content: { text: v.text, buttons: [{ kind: "url", title: v.button, url: v.url }] } },
      ],
    }),
  },
  {
    key: "collect-emails",
    name: "Collect emails",
    summary: "A word in a DM or comment asks for their email and saves it to Contacts.",
    category: "Grow",
    icon: "mail",
    starts: "A comment or DM with your word",
    fields: [
      { key: "keyword", label: "Word people send", kind: "keyword", value: "INFO" },
      { key: "prompt", label: "Question", kind: "textarea", value: "Hi {first_name}! What's your email? We'll send you the details.", max: 1000 },
      { key: "then", label: "After they answer", kind: "textarea", value: "Got it, thank you! Check your inbox soon.", max: 1000 },
    ],
    build: (v) => ({
      triggers: [
        { type: "comment_keyword", keywords: words(v.keyword), public_replies: REPLIES },
        { type: "dm_keyword", keywords: words(v.keyword), public_replies: [] },
      ],
      steps: [{ type: "capture_input", content: { prompt: v.prompt, field: "email", then_text: v.then } }],
    }),
  },
  {
    key: "giveaway",
    name: "Giveaway entry",
    summary: "Commenting your word enters them and sends a confirmation. Entrants are tagged in Contacts.",
    category: "Engage",
    icon: "gift",
    starts: "A comment with your word",
    fields: [
      { key: "keyword", label: "Word people comment", kind: "keyword", value: "WIN" },
      { key: "text", label: "Confirmation DM", kind: "textarea", value: "You're in, {first_name}! We'll announce the winner soon. Good luck!", max: 1000 },
      { key: "tag", label: "Tag entrants as", kind: "text", value: "giveaway", max: 50 },
    ],
    build: (v) => ({
      triggers: [{ type: "comment_keyword", keywords: words(v.keyword), public_replies: ["You're in! Check your DMs", "Entered! Check your DMs"] }],
      steps: [
        { type: "add_tag", content: { tag: v.tag } },
        { type: "message", content: { text: v.text, quick_replies: [] } },
      ],
    }),
  },
  {
    key: "welcome",
    name: "Welcome new DMs",
    summary: "Greets anyone who messages you for the first time.",
    category: "Engage",
    icon: "wave",
    starts: "Someone's first DM",
    fields: [{ key: "text", label: "Welcome message", kind: "textarea", value: "Hi {first_name}, thanks for reaching out! We'll get back to you shortly.", max: 1000 }],
    build: (v) => ({
      triggers: [{ type: "welcome", keywords: [], public_replies: [] }],
      steps: [{ type: "message", content: { text: v.text, quick_replies: [] } }],
    }),
  },
  {
    key: "story-reply",
    name: "Story reply thank-you",
    summary: "Replies when someone responds to your story.",
    category: "Engage",
    icon: "reply",
    starts: "A reply to your story",
    fields: [{ key: "text", label: "Reply", kind: "textarea", value: "Thanks for replying to my story, {first_name}!", max: 1000 }],
    build: (v) => ({
      triggers: [{ type: "story_reply", keywords: [], public_replies: [] }],
      steps: [{ type: "message", content: { text: v.text, quick_replies: [] } }],
    }),
  },
  {
    key: "story-mention",
    name: "Story mention thank-you",
    summary: "Thanks anyone who mentions you in their story.",
    category: "Engage",
    icon: "mention",
    starts: "A mention in someone's story",
    fields: [{ key: "text", label: "Thank-you message", kind: "textarea", value: "Thanks so much for the mention, {first_name}! It means a lot.", max: 1000 }],
    build: (v) => ({
      triggers: [{ type: "story_mention", keywords: [], public_replies: [] }],
      steps: [{ type: "message", content: { text: v.text, quick_replies: [] } }],
    }),
  },
];

/** Card data for the gallery (no functions, safe to send to the browser). */
export const templateCatalog: TemplateMeta[] = TEMPLATES.map(({ build: _build, ...meta }) => meta);

export function getTemplate(key: string): Template | undefined {
  return TEMPLATES.find((t) => t.key === key);
}
