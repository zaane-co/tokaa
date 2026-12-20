import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "@/lib/env";

/**
 * Cookie-based Supabase client used ONLY for dashboard authentication
 * (sign in, sign out, reading the current user). Data access uses db().
 */
export async function authClient() {
  // cookies() first: it marks the render dynamic before env is read.
  const cookieStore = await cookies();
  const env = supabaseEnv();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // proxy.ts refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}

/** The signed-in dashboard user, or null. Verified with Supabase Auth. */
export async function currentUser() {
  const supabase = await authClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
}
