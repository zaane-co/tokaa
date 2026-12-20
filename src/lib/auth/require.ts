import "server-only";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";

/** Every dashboard page, server action and dashboard API route calls this. */
export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
