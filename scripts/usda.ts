import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { usda } from "../src/lib/nutrition/data";
const dir = process.argv[2];
const records = new Map(
  "169757 169756 171844 172421 171284 173424 172217 171477 174257 173757 168462 173944 168871 168893 168933 169260 169702 169703 169704 169910 169926 170000 170150 170162 170169 170393 170438 170457 170554 170567 171287 171410 171412 171413 171845 172231 172337 172430 172475 173044 173412 173468 173756 174256 175176 175177 175194"
    .split(" ")
    .map((id) => [id, new Map<number, number>()]),
);
const lines = (f: string) =>
  readFileSync(join(dir, f + ".csv"), "utf8").split(/\r?\n/);
for (const l of lines("food_nutrient")) {
  const [, id, k, v] = l.slice(1).split('","', 4);
  if (v) records.get(id)?.set(+k, +v);
}
const foods = lines("food")
  .map((l) => l.slice(1, -1).split('","'))
  .filter(([id]) => records.has(id));
const categories = Object.fromEntries(
  lines("food_category")
    .map((l) => l.slice(1, -1).split('","'))
    .map(([id, , name]) => [id, name]),
);
const aliases: Record<string, string> = {
  169757: "sadam chawal annam",
  169756: "arisi",
  171284: "curd dahi thayir",
  172421: "dal paruppu masoor",
  174257: "moong dal",
  173757: "chana kondakadalai",
  168893: "atta",
  168933: "rava sooji",
  175194: "rajma",
  173412: "ghee",
  169260: "bhindi",
  172231: "haldi",
  173424: "muttai",
};
writeFileSync(
  "src/data/usda.json",
  JSON.stringify(
    Array.from(records, ([id, map]) => {
      const [, , name, category, updated] = foods.find((f) => f[0] === id)!;
      return {
        id: "sr-" + id,
        name,
        aliases: aliases[id] || "",
        category: categories[category],
        source: "USDA SR Legacy",
        external: id,
        updated,
        state: /raw/i.test(name)
          ? "Raw"
          : /cooked|boiled|roasted/i.test(name)
            ? "Cooked"
            : "As sold",
        diet: ["171844", "171845"].includes(id)
          ? "Unknown"
          : ["171477", "175176", "175177"].includes(id)
            ? "Omnivore"
            : ["171287", "173424", "172217", "171284", "173412"].includes(id)
              ? "Vegetarian"
              : "Vegan",
        servings: [],
        nutrients: usda((k) => map.get(k)),
      };
    }),
    null,
    2,
  ),
);
