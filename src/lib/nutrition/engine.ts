import {
  type Food,
  type Portion,
  type Profile,
  type Recipe,
  bmr,
  maintenance,
  profile,
  schemas,
} from "../model";
import { type Key, type Values, values, references } from "./data";
import { india } from "./india";
export function targets(input: Profile) {
  const p = profile.parse(input),
    bmi = p.weight / (p.height / 100) ** 2;
  const empty = {
    bmi,
    bmr: null,
    tdee: null,
    intake: {} as Values,
    upper: {} as Values,
    limits: {} as Values,
    ear: {} as Values,
  };
  if (p.special) return empty;
  const tdee = maintenance(p),
    factor =
      p.goal === "Lose body fat"
        ? -1
        : ["Gain weight", "Support muscle gain"].includes(p.goal)
          ? 1
          : 0;
  const energy =
    p.goal === "Custom nutritional targets"
      ? p.energy!
      : Math.round(tdee * (1 + (factor * p.adjust) / 100));
  const base = { ...empty, bmr: bmr(p), tdee };
  if (
    energy < 1200 ||
    energy > 5000 ||
    energy < bmr(p) ||
    bmi < 16 ||
    bmi > 50 ||
    (bmi < 18.5 && energy < tdee - 1)
  )
    return base;
  const { intake, upper } = references(p.age, p.sex === "Male");
  const local =
    p.standard === "ICMR-NIN 2020" ? india(p.age, p.sex === "Male") : null;
  if (local)
    for (const key of Object.keys(local.intake) as Key[]) delete upper[key];
  return {
    ...base,
    intake: {
      ...intake,
      ...local?.intake,
      energy,
      protein: (energy * p.protein) / 400,
      carbs: (energy * (100 - p.fat - p.protein)) / 400,
      fat: (energy * p.fat) / 900,
      fibre: p.fibre ?? intake.fibre,
    } as Values,
    upper,
    ear: local?.ear ?? {},
    limits: { added: energy / 40, sat: energy / 90, sodium: 2300 } as Values,
  };
}
export function scale(n: Values, grams: number) {
  if (!Number.isFinite(grams) || grams <= 0)
    throw Error("Enter a positive weight");
  return values((k) => (n[k] == null ? null : (n[k] * grams) / 100));
}
export function aggregate(parts: Portion[]) {
  const totals = parts.map((p) => scale(p.food.nutrients, p.grams));
  const count = values((k) => totals.filter((n) => n[k] != null).length);
  const sum = values((k) =>
    count[k] ? totals.reduce((v, n) => v + (n[k] ?? 0), 0) : null,
  );
  return { sum, count, size: parts.length };
}
export function recipeFood(r: Recipe, id: string, updated: string): Food {
  const {
    ingredients,
    yield: grams,
    servings,
    name,
  } = schemas.recipes.parse(r);
  const { sum, count, size } = aggregate(ingredients);
  const complete = values((k) => (count[k] === size ? sum[k]! : null));
  const diets = ingredients.map((i) => i.food.diet);
  return {
    id,
    name,
    source: "Recipe · estimated",
    state: "Prepared",
    external: "",
    category: "Recipe",
    aliases: "",
    updated,
    diet: diets.includes("Unknown")
      ? "Unknown"
      : diets.includes("Omnivore")
        ? "Omnivore"
        : diets.includes("Vegetarian")
          ? "Vegetarian"
          : "Vegan",
    servings: [{ unit: "serving", grams: grams / servings }],
    nutrients: scale(complete, 10000 / grams),
  };
}
export function status(
  k: Key,
  total: ReturnType<typeof aggregate>,
  t: ReturnType<typeof targets>,
) {
  const amount = total.sum[k],
    cap = t.upper[k] ?? t.limits[k],
    goal = t.intake[k];
  if (amount != null && cap && amount >= cap)
    return amount === cap ? "At limit" : "Above limit";
  if (amount != null && cap && amount >= cap * 0.9) return "Approaching limit";
  if (amount == null || total.count[k] !== total.size)
    return "Insufficient data";
  if (t.limits[k]) return "Below limit";
  return goal
    ? amount >= goal
      ? "Reference reached"
      : "Below reference"
    : "No reference";
}
export function suggested(foods: Food[], k: Key, diet: Profile["diet"]) {
  return foods
    .filter(
      (f) =>
        f.diet !== "Unknown" &&
        (diet === "Omnivore" || f.diet === diet || f.diet === "Vegan") &&
        (f.nutrients[k] ?? 0) > 0,
    )
    .sort((a, b) => b.nutrients[k]! - a.nutrients[k]!)
    .slice(0, 3);
}
export const dateIn = (zone: string, now = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(now);
export function move(day: string, by: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}
export function sleepHours(bed: string, wake: string) {
  const minutes = (s: string) =>
    Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  return ((minutes(wake) - minutes(bed) + 1440) % 1440) / 60;
}
export const waterTotal = (logs: { ml: number }[]) =>
  logs.reduce((s, l) => s + l.ml, 0);
export function convert(
  value: number,
  weight: boolean,
  imperial: boolean,
  toMetric = false,
) {
  const factor = weight ? 0.45359237 : 2.54;
  return !imperial ? value : toMetric ? value * factor : value / factor;
}
export const fmt = (n: number | null | undefined) =>
  n == null
    ? "—"
    : n > 0 && n < 0.01
      ? "<0.01"
      : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
