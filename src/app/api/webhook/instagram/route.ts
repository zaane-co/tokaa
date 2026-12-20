import { after, type NextRequest } from "next/server";
import { metaEnv } from "@/lib/env";
import { isValidSignature, safeEqual } from "@/lib/security/signature";
import { db } from "@/lib/supabase/admin";
import { processWebhookEvent } from "@/lib/webhook/process";
import { errorMessage, log } from "@/lib/logger";
import type { Json } from "@/lib/supabase/types";

// Gives after() room to finish processing once the 200 has been sent.
export const maxDuration = 60;

/**
 * GET: Meta's verification request. Must answer with hub.challenge as plain
 * text when hub.verify_token matches.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token") ?? "";
  const challenge = params.get("hub.challenge") ?? "";

  if (mode === "subscribe" && safeEqual(token, metaEnv().META_WEBHOOK_VERIFY_TOKEN)) {
    return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

/**
 * POST: event notifications. Verify the signature on the raw bytes, store the
 * payload, return 200 right away, then process after the response is sent.
 */
export async function POST(request: NextRequest) {
  const rawBody = Buffer.from(await request.arrayBuffer());

  if (!isValidSignature(rawBody, request.headers.get("x-hub-signature-256"))) {
    log.warn("webhook rejected: bad signature");
    return new Response("Invalid signature", { status: 401 });
  }

  let payload: Json;
  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  // Store first. If this fails we answer 500 so Meta retries the delivery.
  const { data, error } = await db().from("webhook_events").insert({ raw: payload }).select("id").single();
  if (error || !data) {
    log.error("webhook store failed", { error: error?.message });
    return new Response("Storage error", { status: 500 });
  }

  const eventId = data.id;
  after(async () => {
    try {
      await processWebhookEvent(eventId);
    } catch (err) {
      // The sweep (/api/cron/process-pending) picks up anything left pending.
      log.error("webhook processing crashed", { eventId, error: errorMessage(err) });
    }
  });

  return new Response("EVENT_RECEIVED", { status: 200 });
}
