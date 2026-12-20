import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase/server";
import { authorizeUrl } from "@/lib/meta/oauth";

/** Starts Instagram Login. The state value in a cookie protects against CSRF. */
export async function GET() {
  if (!(await currentUser())) return new Response("Unauthorized", { status: 401 });
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authorizeUrl(state));
  res.cookies.set("ig_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 1800, path: "/" });
  return res;
}
