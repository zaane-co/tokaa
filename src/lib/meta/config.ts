/**
 * Instagram API with Instagram Login.
 * Version checked against the Graph API changelog on 2026-12-19:
 * latest is v27.0 (introduced 2026-11-04).
 */
export const GRAPH_API_VERSION = "v27.0";
// META_GRAPH_BASE_URL is only for local tests against a fake API; leave unset.
export const GRAPH_BASE_URL = process.env.META_GRAPH_BASE_URL || `https://graph.instagram.com/${GRAPH_API_VERSION}`;

/** Webhook fields subscribed per account (POST /<IG_ID>/subscribed_apps). */
export const WEBHOOK_FIELDS = ["messages", "messaging_postbacks", "comments"] as const;
