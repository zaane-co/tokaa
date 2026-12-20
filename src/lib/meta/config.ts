/**
 * Instagram API with Unified login runs on graph.facebook.com (Meta's
 * webhooks setup docs: Instagram user tokens and graph.instagram.com do not
 * work with Unified login). Latest version checked 2026-12-19: v27.0.
 */
export const GRAPH_API_VERSION = "v27.0";
// META_GRAPH_BASE_URL is only for local tests against a fake API; leave unset.
export const GRAPH_BASE_URL = process.env.META_GRAPH_BASE_URL || `https://graph.facebook.com/${GRAPH_API_VERSION}`;

/** Webhook fields subscribed per account (POST /<IG_ID>/subscribed_apps). */
export const WEBHOOK_FIELDS = ["messages", "messaging_postbacks", "comments"] as const;
