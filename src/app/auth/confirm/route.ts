import { database, key, url } from "@/lib/supabase";
import { NextResponse } from "next/server";
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams,
    code = p.get("code"),
    token_hash = p.get("token_hash"),
    reset = p.get("reset") === "1" || p.get("type") === "recovery";
  if (url && key) {
    const { auth } = await database();
    const result = token_hash
      ? await auth.verifyOtp({ token_hash, type: reset ? "recovery" : "email" })
      : code
        ? await auth.exchangeCodeForSession(code)
        : null;
    if (result && !result.error)
      return NextResponse.redirect(
        new URL(reset ? "/reset" : "/dashboard", req.url),
      );
  }
  return NextResponse.redirect(new URL("/login?expired=1", req.url));
}
