import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { profile, tables } from "../src/lib/model";
import { lookup } from "../src/lib/providers";
import starter from "../src/data/usda.json";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const env = process.env,
  url = env.NEXT_PUBLIC_SUPABASE_URL,
  key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
function report(label: string, ok: boolean) {
  console.log(ok ? "PASS" : "INCOMPLETE", label);
  if (!ok) process.exitCode = 1;
}
async function check(label: string, run: () => Promise<void>) {
  try {
    await run();
    report(label, true);
  } catch (error) {
    if (error instanceof Error && /^HTTP \d{3}$/.test(error.message))
      console.log(label, error.message);
    if (error instanceof DOMException && error.name === "TimeoutError")
      console.log(label, "timed out");
    report(label, false);
  }
}
function ensure(ok: unknown): asserts ok {
  if (!ok) throw Error();
}
async function database() {
  ensure(url && /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url));
  const res = await fetch(url + "/auth/v1/settings", {
    headers: key ? { apikey: key } : {},
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  console.log("Supabase Auth HTTP", res.status);
  ensure(res.ok && key);
  const schema = await fetch(url + "/rest/v1/profiles?select=id&limit=0", {
    headers: { apikey: key },
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  console.log("Supabase REST HTTP", schema.status);
  if (schema.status === 404)
    console.log(
      "Profiles missing from REST schema. Apply migrations before checking test accounts.",
    );
  if (!env.CROMATE_TEST_EMAIL_A || !env.CROMATE_TEST_PASSWORD_A)
    console.log(
      "Missing disposable account A. Authenticated table checks unavailable.",
    );
  const client = () =>
    createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  const login = async (which: string) => {
    const email = env["CROMATE_TEST_EMAIL_" + which],
      password = env["CROMATE_TEST_PASSWORD_" + which];
    ensure(email && password);
    const db = client();
    const { data, error } = await db.auth.signInWithPassword({
      email,
      password,
    });
    ensure(!error && data.user);
    return { db, id: data.user.id };
  };
  const a = await login("A");
  report("Test account A sign-in", true);
  for (const name of [
    ...tables,
    "nutrient_definitions",
    "nutrient_reference_values",
  ]) {
    const { error } = await a.db.from(name).select("*", { head: true });
    report("Table " + name, !error);
  }
  const { data } = await a.db
    .from("foods")
    .select("data")
    .is("user_id", null)
    .in(
      "data->>id",
      starter.map((f) => f.id),
    );
  report("Starter foods available", data?.length === starter.length);
  if (!env.CROMATE_TEST_EMAIL_B || !env.CROMATE_TEST_PASSWORD_B)
    console.log("Missing disposable account B. Isolation check unavailable.");
  const b = await login("B");
  ensure(b.id !== a.id);
  report("Distinct test account B sign-in", true);
  if (!process.argv.includes("--persistence")) {
    console.log(
      "Skipped temporary profile check. Use --persistence on empty test accounts.",
    );
    return;
  }
  const test = profile.parse({
    name: "CroMate verification",
    age: 30,
    sex: "Female",
    height: 165,
    weight: 60,
    activity: "Sedentary",
    goal: "Maintain weight",
    diet: "Vegetarian",
    modules: [],
    zone: "Asia/Kolkata",
    units: "Metric",
    theme: "Dark",
    special: false,
    adjust: 5,
    protein: 20,
    fat: 30,
  });
  const { data: row, error } = await a.db
    .from("profiles")
    .insert({ user_id: a.id, data: test })
    .select("id")
    .single();
  ensure(!error && row);
  try {
    const again = await login("A");
    const read = await again.db
      .from("profiles")
      .select("data")
      .eq("id", row.id)
      .single();
    ensure(!read.error && read.data.data.name === test.name);
    report("Onboarding profile persisted after fresh sign-in", true);
    const other = await b.db.from("profiles").select("id").eq("id", row.id);
    ensure(!other.error && other.data.length === 0);
    report("B cannot read A's test profile", true);
  } finally {
    const removed = await a.db
      .from("profiles")
      .delete()
      .eq("id", row.id)
      .eq("user_id", a.id)
      .select("id")
      .single();
    report(
      "Temporary test profile removed",
      !removed.error && removed.data?.id === row.id,
    );
  }
}
report("Supabase publishable key configured", !!key);
report("Personal USDA key configured", !!env.USDA_API_KEY);
Promise.all([
  check("Supabase live checks", database),
  ...["USDA", "Open Food Facts"].map((source) =>
    check(
      source +
        (source === "USDA" && !env.USDA_API_KEY ? " (public DEMO_KEY)" : ""),
      async () => {
        const rows = await lookup(
          source === "USDA" ? "rice" : "paneer",
          source,
          env.USDA_API_KEY || "DEMO_KEY",
        );
        ensure(rows.some((f) => f.external && f.nutrients.energy != null));
        console.log(source, rows.length, "validated foods");
      },
    ),
  ),
]).catch(() => {
  process.exitCode = 1;
});
