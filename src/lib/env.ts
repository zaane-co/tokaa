import "server-only";
import { z } from "zod";

/**
 * Server env, validated on first use (not at import), so `next build` works
 * without secrets present. Each group is validated separately so a route only
 * fails on the variables it actually needs.
 */

const nonEmpty = z.string().trim().min(1);

const supabaseSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: nonEmpty,
  SUPABASE_SERVICE_ROLE_KEY: nonEmpty,
});

const metaSchema = z.object({
  META_APP_ID: nonEmpty,
  META_APP_SECRET: nonEmpty,
  // Optional second secret. An Instagram Login app shows both an "Instagram app
  // secret" and the main Meta "App secret", and Meta's docs do not say which one
  // signs webhooks. Signatures are accepted if they match either.
  META_APP_SECRET_ALT: z.string().trim().optional(),
  META_WEBHOOK_VERIFY_TOKEN: nonEmpty,
  META_REDIRECT_URI: z.url(),
  // Facebook Login for Business configuration ("Instagram API (Unified Login)").
  META_CONFIG_ID: nonEmpty,
});

const securitySchema = z.object({
  TOKEN_ENCRYPTION_KEY: nonEmpty,
  CRON_SECRET: z.string().trim().min(16, "CRON_SECRET must be at least 16 characters"),
});

// QStash is optional: without it, delayed steps run from the cron sweep.
const qstashSchema = z.object({
  QSTASH_TOKEN: z.string().trim().optional(),
  QSTASH_CURRENT_SIGNING_KEY: z.string().trim().optional(),
  QSTASH_NEXT_SIGNING_KEY: z.string().trim().optional(),
});

const appSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url(),
});

function makeGetter<T extends z.ZodType>(name: string, schema: T): () => z.infer<T> {
  let cached: z.infer<T> | undefined;
  return () => {
    if (cached) return cached;
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      // Only variable NAMES are reported, never values.
      const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Invalid or missing ${name} env vars: ${missing}`);
    }
    cached = parsed.data;
    return cached;
  };
}

export const supabaseEnv = makeGetter("Supabase", supabaseSchema);
export const metaEnv = makeGetter("Meta", metaSchema);
export const securityEnv = makeGetter("security", securitySchema);
export const qstashEnv = makeGetter("QStash", qstashSchema);
export const appEnv = makeGetter("app", appSchema);
