import test from "node:test";
import assert from "node:assert/strict";
import { bmr, maintenance, profile, food, schemas } from "../src/lib/model";
import {
  targets,
  aggregate,
  scale,
  recipeFood,
  dateIn,
  sleepHours,
  waterTotal,
  convert,
  status,
  suggested,
  move,
} from "../src/lib/nutrition/engine";
import { references } from "../src/lib/nutrition/data";
import data from "../src/data/usda.json";
const p = profile.parse({
  name: "Test",
  age: 30,
  sex: "Male",
  weight: 70,
  height: 175,
  activity: "Moderately active",
  goal: "Maintain weight",
  diet: "Vegan",
  units: "Metric",
  theme: "System",
  zone: "Asia/Kolkata",
  special: false,
  adjust: 5,
  modules: [],
  protein: 20,
  fat: 30,
});
const foods = data.map((f) => food.parse(f)),
  rice = foods[0],
  part = { food: rice, grams: 50 };
test("Mifflin and activity", () => {
  assert.equal(bmr(p), 1648.75);
  assert.equal(bmr({ ...p, sex: "Female" }), 1482.75);
  assert.equal(maintenance(p), 1648.75 * 1.55);
});
test("ICMR selection, sex, boundaries and explicit fallback without cross-source ULs", () => {
  const local = { ...p, standard: "ICMR-NIN 2020" as const };
  assert.equal(targets(p).intake.iron, 8);
  assert.equal(targets({ ...local, age: 19 }).intake.iron, 19);
  assert.equal(targets({ ...local, age: 39, sex: "Female" }).intake.iron, 29);
  assert.equal(targets(local).upper.iron, undefined);
  assert.equal(targets(local).ear.iron, 11);
  assert.equal(targets(local).intake.a, 900);
  assert.equal(targets({ ...local, age: 40 }).intake.iron, 8);
  assert.equal(targets({ ...local, age: 18 }).intake.iron, 11);
  assert.deepEqual(targets({ ...local, special: true }).ear, {});
});
test("known contributions remain visible when another food is missing a value", () => {
  const sum = (iron: number) =>
    aggregate([
      { grams: 100, food: { ...rice, nutrients: { iron } } },
      { grams: 100, food: { ...rice, nutrients: { iron: null } } },
    ]);
  assert.equal(status("iron", sum(2), targets(p)), "Insufficient data");
  assert.equal(status("iron", sum(42), targets(p)), "Approaching limit");
  assert.equal(status("iron", sum(45), targets(p)), "At limit");
  assert.equal(status("iron", sum(46), targets(p)), "Above limit");
});
test("macro consistency and conservative goals", () => {
  const { intake: n } = targets({ ...p, goal: "Lose body fat" });
  assert.equal(n.energy, Math.round(maintenance(p) * 0.95));
  assert.ok(
    Math.abs(n.protein! * 4 + n.carbs! * 4 + n.fat! * 9 - n.energy!) < 1e-8,
  );
  assert.deepEqual(targets({ ...p, special: true }).intake, {});
});
test("invalid data", () => {
  for (const changes of [
    { age: 17 },
    { fat: 35, protein: 35 },
    { weight: -1 },
    { height: NaN },
    { adjust: 50 },
    { zone: "bad" },
    { goal: "Custom nutritional targets" as const, energy: 4900 },
  ])
    assert.throws(() => targets({ ...p, ...changes }));
  assert.throws(() => scale({}, -5));
  assert.throws(() =>
    schemas.diary_entries.parse({ ...part, meal: "", date: "2026-02-31" }),
  );
});
test("coverage and scaling", () => {
  assert.equal(scale(rice.nutrients, 50).energy, 65);
  const a = aggregate([
    part,
    { grams: 100, food: { ...rice, nutrients: { iron: 0 } } },
  ]);
  assert.equal(a.sum.energy, 65);
  assert.equal(a.count.energy, 1);
  assert.equal(a.sum.b7, null);
  assert.equal(status("energy", a, targets(p)), "Insufficient data");
  assert.equal(aggregate([]).sum.energy, null);
  assert.equal(
    aggregate([{ ...part, food: { ...rice, nutrients: { iron: 0 } } }]).sum
      .iron,
    0,
  );
});
test("recipe output and missing data", () => {
  const f = recipeFood(
    {
      ingredients: [
        part,
        { ...part, food: { ...rice, nutrients: { energy: 130 } } },
      ],
      yield: 200,
      servings: 4,
      name: "Rice",
    },
    "a",
    "2026-01-01",
  );
  assert.equal(f.nutrients.energy, 65);
  assert.equal(f.nutrients.protein, null);
  assert.equal(f.servings[0].grams, 50);
});
test("historical snapshot decoupled", () => {
  const item = structuredClone(part),
    log = schemas.diary_entries.parse({
      ...item,
      date: "2026-12-01",
      meal: "Lunch",
    });
  item.food.nutrients.energy = 10;
  assert.equal(log.food.nutrients.energy, 130);
});
test("adult DRI boundaries and food filters", () => {
  assert.equal(references(18, false).intake.calcium, 1300);
  assert.equal(references(31, true).intake.magnesium, 420);
  assert.equal(references(71, false).intake.d, 20);
  assert.ok(
    suggested(foods, "protein", "Vegan").every((f) => f.diet === "Vegan"),
  );
});
test("units and dates", () => {
  assert.equal(convert(1, true, true, true), 0.45359237);
  assert.equal(convert(2.54, false, true), 1);
  assert.equal(
    dateIn("Asia/Kolkata", new Date("2026-12-31T19:00Z")),
    "2027-01-01",
  );
  assert.equal(move("2024-03-01", -1), "2024-02-29");
  assert.equal(sleepHours("23:45", "07:15"), 7.5);
  assert.equal(waterTotal([{ ml: 100 }, { ml: 250 }]), 350);
});
test("AA text token pairs", () => {
  const l = (hex: string) =>
    hex
      .match(/../g)!
      .map((x) => parseInt(x, 16) / 255)
      .reduce(
        (a, v, i) =>
          a +
          [0.2126, 0.7152, 0.0722][i] *
            (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
        0,
      );
  for (const [background, colors] of [
    ["1e1e22", ["aaaab2", "f6f0e6", "f58da1", "ffcb85"]],
    ["f4ede6", ["615f5f", "111111", "93253e", "874400"]],
    ["a62d46", ["fffaf5"]],
  ] as const)
    for (const c of colors)
      assert.ok(
        (Math.max(l(c), l(background)) + 0.05) /
          (Math.min(l(c), l(background)) + 0.05) >=
          4.5,
      );
});
