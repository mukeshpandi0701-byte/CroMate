import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
export async function proxy(req: NextRequest) {
  const runtime = process.env;
  const url = runtime.NEXT_PUBLIC_SUPABASE_URL,
    key = runtime.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const login = () => NextResponse.redirect(new URL("/login", req.url));
  if (!url || !key) return login();
  let res = NextResponse.next({ request: req });
  const db = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(items) {
        items.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        items.forEach(({ name, value, options }) =>
          res.cookies.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: "lax",
            secure: req.nextUrl.protocol === "https:",
          }),
        );
      },
    },
  });
  if (!(await db.auth.getUser()).data.user) return login();
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
export const config = {
  matcher: [
    "/dashboard",
    "/diary",
    "/nutrition/:path*",
    "/recipes",
    "/food",
    "/progress",
    "/profile",
    "/settings",
    "/onboarding",
    "/workouts",
    "/sleep",
    "/hydration",
    "/reset",
  ],
};
