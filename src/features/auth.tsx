"use client";
import Link from "next/link";
import { useState } from "react";
import { Brand, Button, Field, Privacy } from "@/components/ui";
export const actions = {
  login: "Sign in",
  register: "Create account",
  "forgot-password": "Recover password",
  reset: "Set new password",
  logout: "Sign out",
  delete: "Delete account",
};
export function AuthForm({ action }: { action: keyof typeof actions }) {
  const [message, set] = useState(""),
    [pending, busy] = useState(false);
  return (
    <form
      method="post"
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          action === "delete" &&
          !confirm("Permanently delete your account and all records?")
        )
          return;
        const body = Object.fromEntries(new FormData(e.currentTarget));
        set("");
        busy(true);
        try {
          const r = await fetch("/api/auth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...body, action }),
          });
          const result = await r.json();
          if (result.path) {
            if (typeof BroadcastChannel === "function") {
              const updates = new BroadcastChannel("cromate-session");
              updates.postMessage("changed");
              updates.close();
            }
            location.replace(result.path);
          } else set(result.message || result.error);
        } catch {
          set("Connection failed. Please try again.");
        } finally {
          busy(false);
        }
      }}
    >
      {["login", "register", "forgot-password"].includes(action) && (
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
      )}
      {action !== "forgot-password" && action !== "logout" && (
        <Field
          label={
            action === "delete"
              ? "Confirm your password"
              : "Password · 8 characters minimum"
          }
          type="password"
          autoComplete={
            action === "login" || action === "delete"
              ? "current-password"
              : "new-password"
          }
          name="password"
          minLength={8}
          maxLength={128}
          required
        />
      )}
      <Button
        variant={action === "logout" ? "outline" : "primary"}
        disabled={pending}
      >
        {pending ? "Please wait…" : actions[action]}
      </Button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
export function Auth({
  action,
  expired,
}: {
  action: keyof typeof actions;
  expired: boolean;
}) {
  return (
    <main className="auth">
      <div className="panel stack">
        <Brand />
        <div>
          <h1>{actions[action]}</h1>
          <p>
            {action === "register"
              ? "Check your inbox for a verification link after signing up. Email delivery limits may apply."
              : action === "forgot-password"
                ? "Enter your account email to request a reset link. Email delivery limits may apply."
                : action === "login"
                  ? "Welcome back to your nutrition diary."
                  : "Choose a new password for your diary."}
          </p>
        </div>
        {expired && (
          <p role="alert">Link invalid or expired. Request a new email.</p>
        )}
        <AuthForm action={action} />
        <div className="row">
          {action === "login" ? (
            <>
              <Link href="/register">Create account</Link>
              <Link href="/forgot-password">Forgot password?</Link>
            </>
          ) : (
            <Link href="/login">Back to sign in</Link>
          )}
        </div>
        <Privacy />
      </div>
    </main>
  );
}
