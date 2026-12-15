import { database, failure, key, sameSite, url } from "@/lib/supabase";
import { z } from "zod";
const schema = z.object({
  action: z.enum([
    "login",
    "register",
    "forgot-password",
    "reset",
    "logout",
    "delete",
  ]),
  email: z.email().max(254).optional(),
  password: z.string().min(8).max(128).optional(),
});
export async function POST(req: Request) {
  if (!sameSite(req)) return failure("Invalid origin", 403);
  if (!url || !key)
    return failure("Connect Supabase in .env.local to use accounts.", 503);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return failure("Check your email and password (8–128 characters).");
  const { action, email, password } = parsed.data;
  const db = await database(),
    auth = db.auth;
  const done = (path: string) => Response.json({ path });
  const invalid = failure(
    "Unable to continue. Check your credentials or email verification and try again later.",
  );
  function authFailure(error: { code?: string; status?: number }) {
    if (error.code === "over_email_send_rate_limit")
      return failure(
        "The email sending limit has been reached. Check your inbox and spam folder for an earlier message, or try again later.",
        429,
      );
    if (error.status === 429)
      return failure(
        "Too many attempts. Please wait before trying again.",
        429,
      );
    if (error.code === "email_address_not_authorized")
      return failure(
        "Email delivery is restricted for this project. Contact the app owner to enable delivery to your address.",
        403,
      );
    if (error.code === "email_not_confirmed")
      return failure(
        "Confirm your email using the link in your inbox before signing in.",
        403,
      );
    return invalid;
  }
  if (action === "logout" || action === "delete") {
    if (action === "delete") {
      const {
        data: { user },
      } = await auth.getUser();
      if (
        !user?.email ||
        !password ||
        (await auth.signInWithPassword({ email: user.email, password }))
          .error ||
        (await db.rpc("delete_my_account")).error
      )
        return invalid;
    }
    const { error } = await auth.signOut({ scope: "local" });
    return error && action === "logout" ? invalid : done("/login");
  }
  if (action === "reset") {
    if (!password || (await auth.updateUser({ password })).error)
      return invalid;
    return done("/dashboard");
  }
  if (!email) return invalid;
  const callback = new URL("/auth/confirm", req.headers.get("origin")!).href;
  if (action === "forgot-password") {
    const { error } = await auth.resetPasswordForEmail(email, {
      redirectTo: callback + "?reset=1",
    });
    return error
      ? authFailure(error)
      : Response.json({
          message: "If an account exists, check your inbox for a reset link.",
        });
  }
  if (!password) return invalid;
  const { data, error } =
    action === "login"
      ? await auth.signInWithPassword({ email, password })
      : await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callback },
        });
  if (error) return authFailure(error);
  return data.session
    ? done("/dashboard")
    : Response.json({
        message: "Check your inbox to verify your email, then sign in.",
      });
}
