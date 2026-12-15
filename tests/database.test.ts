import { PGlite } from "@electric-sql/pglite";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkpointData } from "../scripts/checkpoint-data";
import { tables, schemas } from "../src/lib/model";
import starter from "../src/data/usda.json";
test("migration, repeatable seed, RLS and account cascade", async () => {
  const db = new PGlite(),
    a = crypto.randomUUID(),
    b = crypto.randomUUID();
  try {
    await db.exec(
      `create schema auth;create role anon;create role authenticated;create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');create function auth.uid() returns uuid stable language sql as $$ select current_setting('test.uid')::uuid $$;grant usage on schema auth to authenticated;`,
    );
    await db.exec(readFileSync("supabase/migrations/001_cromate.sql", "utf8"));
    await db.exec(
      readFileSync("supabase/migrations/002_reference_sources.sql", "utf8"),
    );
    const seed = readFileSync("supabase/seed.sql", "utf8");
    await db.exec(seed);
    await db.exec(seed);
    const sample = checkpointData(starter[0]);
    await db.exec("set role authenticated");
    for (const table of tables) {
      const data = JSON.stringify(schemas[table].parse(sample[table]));
      await db.exec(`set test.uid='${a}'`);
      const insert = `insert into ${table}(user_id,data) values($1,$2) returning id`;
      const {
        rows: [{ id }],
      } = await db.query<{ id: string }>(insert, [a, data]);
      await db.exec(`set test.uid='${b}'`);
      for (const sql of [
        `select id from ${table} where id=$1`,
        `update ${table} set data=data where id=$1 returning id`,
        `delete from ${table} where id=$1 returning id`,
      ]) {
        assert.equal((await db.query(sql, [id])).rows.length, 0, table);
      }
      await assert.rejects(db.query(insert, [a, data]), { code: "42501" });
      await db.exec(`set test.uid='${a}'`);
      assert.equal(
        (await db.query(`delete from ${table} where id=$1 returning id`, [id]))
          .rows.length,
        1,
        table,
      );
    }
    await db.exec(
      `set role authenticated;set test.uid='${a}';insert into profiles(user_id,data) values('${a}','{"age":30}');insert into foods(user_id,data) values('${a}','{"id":"mine"}');`,
    );
    const count = async (table: string) =>
      (await db.query<{ n: number }>("select count(*)::int n from " + table))
        .rows[0].n;
    assert.equal(await count("foods"), 83);
    assert.equal(await count("nutrient_reference_values"), 316);
    await db.exec(`set test.uid='${b}'`);
    assert.equal(await count("profiles"), 0);
    assert.equal(await count("foods"), 82);
    assert.equal(
      (await db.query("delete from foods returning id")).rows.length,
      0,
    );
    assert.equal(
      (await db.query("update profiles set data='{}' returning id")).rows
        .length,
      0,
    );
    await assert.rejects(
      db.exec(`insert into profiles(user_id,data) values('${a}','{"age":31}')`),
    );
    await db.exec(`set test.uid='${a}';select delete_my_account();reset role`);
    assert.equal(await count("profiles"), 0);
    assert.equal(await count("auth.users"), 1);
    assert.equal(await count("foods"), 82);
  } finally {
    await db.close();
  }
});
