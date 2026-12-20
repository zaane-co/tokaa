import { createHmac } from "node:crypto";
import "server-only";
import { GRAPH_BASE_URL } from "@/lib/meta/config";

/** An error returned by Meta's API, with its code so it can be logged. */
export class MetaApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number,
    readonly subcode?: number,
  ) {
    super(message);
    this.name = "MetaApiError";
  }
  /** "code/subcode: message", the form written to message_logs.error. */
  describe(): string {
    const c = this.code !== undefined ? `${this.code}${this.subcode ? `/${this.subcode}` : ""}: ` : "";
    return `${c}${this.message}`;
  }
}

// Throttling and temporary errors worth retrying (Graph API error codes).
const TRANSIENT_CODES = new Set([1, 2, 4, 17, 32, 341, 613]);

type Options = {
  method?: "GET" | "POST" | "DELETE";
  token?: string;
  query?: Record<string, string>;
  json?: unknown;
  form?: Record<string, string>;
  /** Full URL for hosts other than the Graph base URL. */
  url?: string;
  retries?: number;
};

/**
 * Calls the Graph API. Tokens go in the Authorization header (or a
 * query param where Meta requires it) and are never part of an error message.
 */
export async function graph<T>(path: string, opts: Options = {}): Promise<T> {
  const url = new URL(opts.url ?? `${GRAPH_BASE_URL}${path}`);
  for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v);

  const headers: Record<string, string> = {};
  if (opts.token) {
    headers.Authorization = `Bearer ${opts.token}`;
    // appsecret_proof proves the call comes from this server (Meta: "Securing requests").
    const secret = process.env.META_APP_SECRET?.trim();
    if (secret && !opts.url) url.searchParams.set("appsecret_proof", createHmac("sha256", secret).update(opts.token).digest("hex"));
  }
  let body: string | URLSearchParams | undefined;
  if (opts.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.json);
  } else if (opts.form) {
    body = new URLSearchParams(opts.form);
  }

  const retries = opts.retries ?? 2;
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { method: opts.method ?? "GET", headers, body, cache: "no-store" });
    } catch (err) {
      if (attempt < retries) {
        await sleep(backoff(attempt));
        continue;
      }
      throw new MetaApiError(`network error: ${(err as Error).message}`, 0);
    }

    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (res.ok) return data as T;

    const e = (data as { error?: { message?: string; code?: number; error_subcode?: number; is_transient?: boolean } } | null)?.error;
    const err = new MetaApiError(
      e?.message ?? (data as { error_message?: string } | null)?.error_message ?? `HTTP ${res.status}`,
      res.status,
      e?.code ?? (data as { code?: number } | null)?.code,
      e?.error_subcode,
    );
    const transient = res.status >= 500 || e?.is_transient || (err.code !== undefined && TRANSIENT_CODES.has(err.code));
    if (transient && attempt < retries) {
      await sleep(backoff(attempt));
      continue;
    }
    throw err;
  }
}

const backoff = (attempt: number) => 500 * 3 ** attempt + Math.floor(Math.random() * 250);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
