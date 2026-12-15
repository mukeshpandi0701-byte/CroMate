import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { schemas, tables, type Table } from "../src/lib/model";
import { checkpointData } from "./checkpoint-data";
import { searchFoods } from "../src/lib/food-search";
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
  const { data: shared, count } = await a.db
    .from("foods")
    .select("data", { count: "exact" })
    .is("user_id", null);
  ensure(shared);
  const catalogue = shared.map((row) => schemas.foods.parse(row.data));
  report(
    "Exactly 82 shared foods including all expected IDs",
    count === 82 &&
      starter.every((f) =>
        catalogue.some((s) => s.id === f.id && s.external === f.external),
      ),
  );
  const refs = await a.db
    .from("nutrient_reference_values")
    .select(
      "nutrient,sex,age_min,age_max,source,edition,amount,ear,upper_limit,kind",
      { count: "exact" },
    );
  report(
    "316 references including 16 ICMR-NIN records with EAR",
    refs.count === 316 &&
      refs.data?.filter((r) => r.source === "ICMR-NIN" && r.ear != null)
        .length === 16,
  );
  report(
    "Tamil and Tanglish hosted catalogue search",
    ["தயிர்", "thayir", "curd"].every(
      (q) => searchFoods(catalogue, q)[0]?.id === "sr-171284",
    ),
  );
  const b =
    env.CROMATE_TEST_EMAIL_B && env.CROMATE_TEST_PASSWORD_B
      ? await login("B")
      : null;
  report("Distinct disposable account B", !!b && b.id !== a.id);
  if (!process.argv.includes("--persistence")) {
    ensure(b);
    return;
  }
  ensure(!b || b.id !== a.id);
  const sample = checkpointData(catalogue.find((r) => r.id === "sr-169757"));
  const created = new Map<Table, string>();
  for (const table of tables) {
    const preflight = await a.db
      .from(table)
      .select("id", { head: true, count: "exact" })
      .eq("user_id", a.id);
    if (preflight.error || preflight.count !== 0) {
      console.log(
        "Refusing writes: test account A must have no existing private records.",
      );
      throw Error();
    }
  }
  try {
    for (const table of tables) {
      const data = schemas[table].parse(sample[table]);
      const result = await a.db
        .from(table)
        .insert({ user_id: a.id, data })
        .select("id")
        .single();
      ensure(!result.error && result.data);
      created.set(table, result.data.id);
    }
    const again = await login("A");
    for (const [table, id] of created) {
      const read = await again.db
        .from(table)
        .select("data")
        .eq("id", id)
        .single();
      ensure(!read.error && read.data);
      const parsed = schemas[table].parse(read.data.data);
      report(
        "Persisted " + table,
        JSON.stringify(parsed) ===
          JSON.stringify(schemas[table].parse(sample[table])),
      );
      if (!b) continue;
      const other = b.db.from(table);
      const readOther = await other.select("id").eq("id", id);
      const updateOther = await other
        .update({ data: sample[table] })
        .eq("id", id)
        .select("id");
      const deleteOther = await other.delete().eq("id", id).select("id");
      report(
        "B blocked from reading, updating and deleting A's " + table,
        [readOther, updateOther, deleteOther].every(
          (result) => !result.error && result.data?.length === 0,
        ),
      );
    }
    ensure(b);
  } finally {
    for (const [table, id] of [...created].reverse()) {
      const cleanup = await a.db
        .from(table)
        .delete()
        .eq("user_id", a.id)
        .eq("id", id)
        .select("id")
        .single();
      report(
        "Removed temporary " + table,
        !cleanup.error && cleanup.data?.id === id,
      );
    }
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
