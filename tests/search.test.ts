import test from "node:test";
import assert from "node:assert/strict";
import {
  searchFoods,
  templateParts,
  templates,
  matchScore,
  providerQuery,
} from "../src/lib/food-search";
import starter from "../src/data/usda.json";
import { food } from "../src/lib/model";
const foods = starter.map((f) => food.parse(f));
test("Tamil, Tanglish, English and minor misspellings find the same source", () => {
  for (const q of ["தயிர்", "Thayir", "thayri", "CURD", "curd!", "yoghurt"])
    assert.equal(searchFoods(foods, q)[0]?.external, "171284", q);
  assert.equal(searchFoods(foods, "சோறு")[0].state, "Cooked");
  assert.equal(searchFoods(foods, "ulundhu raw")[0].external, "174259");
  assert.equal(providerQuery("கேழ்வரகு"), "finger millet");
  assert.equal(searchFoods(foods, "ragi").length, 0);
});
test("templates cover all ingredient IDs without assigning invented weights", () => {
  for (const t of templates) {
    const parts = templateParts(t, foods);
    assert.equal(parts.length, t.ids.length);
    assert.ok(
      parts.every((p) => p.grams === 0 && p.food.source === "USDA SR Legacy"),
    );
  }
  assert.ok(matchScore(templates[0].aliases, "இட்லி"));
  assert.equal(searchFoods(foods, "idli").length, 0);
});
test("most recent snapshot wins for repeat items", () => {
  const latest = { ...foods[0], aliases: "latest" };
  assert.equal(searchFoods([latest, ...foods], "rice")[0], latest);
});
