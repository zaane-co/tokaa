/** Feature pages on the website. Plain content, kept with the code. */

export type Feature = {
  slug: string;
  name: string;
  icon: "lock" | "calendar" | "nodes" | "reply" | "log" | "users";
  summary: string; // one line on cards
  intro: string; // under the page title
  points: { title: string; body: string }[];
  how: string[]; // numbered steps
  automations?: string[]; // template keys that use it
};

export const FEATURES: Feature[] = [
  {
    slug: "follow-gate",
    name: "Follow gate",
    icon: "lock",
    summary: "People follow you before they get the link. Every tap checks again.",
    intro: "Turn every comment into a new follower. TOKAA asks people to follow you first, checks that they did, and only then sends what they asked for.",
    points: [
      { title: "Checks the follow for real", body: "When they tap I've followed, TOKAA asks Instagram whether they follow you. No honour system." },
      { title: "A friendly second chance", body: "Not following yet? They get a reminder you write, with the button again. Every tap checks again." },
      { title: "Shown on the canvas", body: "In Node view the gate has two paths: when they follow, and a red dashed path for when they have not yet." },
    ],
    how: ["Add a Follow gate step before your link.", "Write the ask, the reminder and the button text.", "Go live. The link goes out only to followers."],
    automations: ["follow-unlock"],
  },
  {
    slug: "content-scheduler",
    name: "Content scheduler",
    icon: "calendar",
    summary: "Plan posts, reels and stories on a calendar. TOKAA publishes them on time.",
    intro: "See your week at a glance and let TOKAA post for you. Posts, carousels, reels and stories go to Instagram at the time you pick.",
    points: [
      { title: "Day, week and month views", body: "Click any empty slot to start a post at that time. Drafts and upcoming posts sit beside the calendar." },
      { title: "Publishes every minute", body: "TOKAA checks the queue every minute and publishes what is due, so nothing is late." },
      { title: "Tells you what went wrong", body: "If Instagram refuses a post, it is marked Needs attention with the reason in plain words." },
    ],
    how: ["Open Scheduler and click a time on the calendar.", "Pick Post, Reel or Story and add your media and caption.", "Schedule it. TOKAA publishes it at that time."],
  },
  {
    slug: "visual-editor",
    name: "Compact and Node editors",
    icon: "nodes",
    summary: "A quick form for simple automations and a canvas for anything longer.",
    intro: "Two views of the same automation. Compact is a short form with a live phone preview. Node is a canvas where every step is a card you can connect and move.",
    points: [
      { title: "Compact", body: "Pick the trigger, the post and the word, then write the DMs. A phone preview shows exactly what people will see." },
      { title: "Node", body: "Add messages, buttons, a follow gate, delays, tags and questions, in any order. Drag steps around to keep it tidy." },
      { title: "Always in sync", body: "Edit in one view and the other updates. Save once and both are stored." },
    ],
    how: ["Open an automation, or start from a ready-made one.", "Switch between Compact and Node at the top.", "Save, then go live."],
  },
  {
    slug: "comment-replies",
    name: "Replies under the post",
    icon: "reply",
    summary: "A public reply goes up with every DM, so others see it works.",
    intro: "When someone comments your word, TOKAA can reply under their comment as well as sending the DM. People reading the comments see it working and join in.",
    points: [
      { title: "Several replies, picked at random", body: "Write up to three replies. TOKAA picks one each time, so the comments never look copied." },
      { title: "Any post or one post", body: "Run an automation on a single post or reel, or on everything you publish." },
      { title: "Words you choose", body: "Match one word, several words, or any comment at all." },
    ],
    how: ["Choose Comment on a post as the trigger.", "Turn on reply to their comments under the post.", "Write a few replies and go live."],
    automations: ["comment-link", "giveaway"],
  },
  {
    slug: "activity-log",
    name: "Activity log",
    icon: "log",
    summary: "Every run shows who it was, what matched and what was sent.",
    intro: "See exactly what TOKAA did and when. Every comment, DM and tap is logged in plain words, so you can check an automation is working in seconds.",
    points: [
      { title: "Every message, in order", body: "What came in, which automation it matched, and each message that went out, with the time." },
      { title: "Clear errors", body: "If Instagram refuses a message, the reason is shown, not a code." },
      { title: "Test with a second account", body: "Comment from another account and watch the run appear." },
    ],
    how: ["Go live with an automation.", "Comment or DM the word from another account.", "Open Activity and follow each step."],
  },
  {
    slug: "contacts",
    name: "Contacts",
    icon: "users",
    summary: "Everyone who talks to your automations, with tags and the answers they gave.",
    intro: "Every person who comments or DMs is saved as a contact. Tags and answers from your automations are saved with them, so leads are never lost in your inbox.",
    points: [
      { title: "Emails and phone numbers", body: "Ask a question in a DM and the answer is checked and saved on the contact." },
      { title: "Tags", body: "Label people as they go through an automation, like lead or giveaway." },
      { title: "One list for every automation", body: "See everyone in one place, whichever post or word brought them in." },
    ],
    how: ["Add an Ask a question or Add tag step to an automation.", "Go live.", "Open Contacts to see who came in."],
    automations: ["collect-emails", "giveaway"],
  },
];

export const getFeature = (slug: string) => FEATURES.find((f) => f.slug === slug);
