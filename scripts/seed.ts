import { readFileSync, writeFileSync } from "node:fs";
import { food } from "../src/lib/model";
import { definitions, keys, references, kind } from "../src/lib/nutrition/data";
import starter from "../src/data/usda.json";
import { india } from "../src/lib/nutrition/india";
const quote = (s: string) => "'" + s.replaceAll("'", "''") + "'";
const lines = ["begin;"];
if (!process.argv[2]) {
  for (const k of keys)
    lines.push(
      `insert into public.nutrient_definitions(key,label,unit) values('${k}','${definitions[k][0]}','${definitions[k][1]}') on conflict(key) do update set label=excluded.label,unit=excluded.unit;`,
    );
  for (const sex of ["Male", "Female"]) {
    const { intake, ear } = india(19, sex === "Male");
    for (const k of keys)
      if (intake[k])
        lines.push(
          `insert into public.nutrient_reference_values(nutrient,sex,age_min,age_max,kind,amount,ear,source,edition) values('${k}','${sex}',19,39,'RDA',${intake[k]},${ear[k]},'ICMR-NIN','2020, brief note tables 3-4') on conflict(nutrient,sex,age_min,source) do update set amount=excluded.amount,ear=excluded.ear,edition=excluded.edition;`,
        );
  }
  for (const sex of ["Male", "Female"])
    for (const [lo, hi] of [
      [18, 18],
      [19, 30],
      [31, 50],
      [51, 70],
      [71, 110],
    ]) {
      const { intake, upper } = references(lo, sex === "Male");
      for (const k of keys)
        if (intake[k])
          lines.push(
            `insert into public.nutrient_reference_values(nutrient,sex,age_min,age_max,kind,amount,upper_limit,source,edition) values('${k}','${sex}',${lo},${hi},'${kind(k)}',${intake[k]},${upper[k] ?? "null"},'Health Canada DRI tables','Web snapshot 2026-12-13') on conflict(nutrient,sex,age_min,source) do update set amount=excluded.amount,upper_limit=excluded.upper_limit,edition=excluded.edition;`,
          );
    }
}
const rows = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2], "utf8"))
  : starter;
for (const item of rows) {
  const f = food.parse(item);
  if (!f.external) throw Error("Missing external id");
  lines.push(
    `insert into public.foods(data) values(${quote(JSON.stringify(f))}::jsonb) on conflict ((data->>'id')) where user_id is null do update set data=excluded.data;`,
  );
}
writeFileSync(
  process.argv[2] ? "supabase/import.sql" : "supabase/seed.sql",
  [...lines, "commit;"].join("\n"),
);
