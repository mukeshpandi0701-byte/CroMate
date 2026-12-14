import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { url, key } from "./server-config";
export { url, key };
export async function database() {
  const jar = await cookies();
  return createServerClient(url!, key!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) =>
        items.forEach(({ name, value, options }) =>
          jar.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: "lax",
            secure:
              process.env.NODE_ENV === "production" &&
              url!.startsWith("https:"),
          }),
        ),
    },
  });
}
export function failure(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
export function sameSite(request: Request) {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return false;
  const protocol =
    request.headers.get("x-forwarded-proto") ||
    new URL(request.url).protocol.slice(0, -1);
  return origin === protocol + "://" + request.headers.get("host");
}
