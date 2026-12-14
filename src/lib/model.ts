import { z } from "zod";
import { keys, values } from "./nutrition/data";
import { standards } from "./nutrition/india";
export const activity = {
  Sedentary: 1.2,
  "Lightly active": 1.375,
  "Moderately active": 1.55,
  "Very active": 1.725,
  "Extra active": 1.9,
};
export const goals = [
  "Maintain weight",
  "Lose body fat",
  "Gain weight",
  "Support muscle gain",
  "Improve general nutrition",
  "Custom nutritional targets",
] as const;
export const modules = ["workouts", "sleep", "hydration"] as const;
export const diets = ["Omnivore", "Vegetarian", "Vegan"] as const;
const str = z.string().trim().min(1).max(240),
  note = z.string().max(1000).default(""),
  num = (max: number, min = 0.01) => z.number().min(min).max(max),
  day = z.iso.date();
export const profile = z
  .object({
    name: str.max(60),
    age: num(110, 18).int(),
    sex: z.enum(["Female", "Male"]),
    height: num(245, 120),
    weight: num(300, 35),
    target: num(300, 35).optional(),
    activity: z.enum(Object.keys(activity) as [keyof typeof activity]),
    goal: z.enum(goals),
    diet: z.enum(diets),
    units: z.enum(["Metric", "Imperial"]),
    theme: z.enum(["Dark", "Light", "System"]),
    standard: z.enum(standards).default("Health Canada DRI"),
    zone: str.refine((v) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }, "Invalid time zone"),
    modules: z.array(z.enum(modules)),
    water: num(10000, 100).optional(),
    special: z.boolean(),
    adjust: num(10, 0),
    energy: num(5000, 1200).optional(),
    protein: num(35, 10),
    fat: num(35, 20),
    fibre: num(80, 10).optional(),
  })
  .superRefine((p, c) => {
    const error = (message: string) => c.addIssue({ code: "custom", message });
    if (p.protein + p.fat > 55)
      error("Leave at least 45% of energy for carbohydrates.");
    if (!p.special && p.goal === goals[5] && !p.energy)
      error("Set your custom energy target.");
    if (
      !p.special &&
      p.energy &&
      p.goal === goals[5] &&
      Math.abs(p.energy / maintenance(p) - 1) > 0.15 + Number.EPSILON
    )
      error("Keep custom energy within 15% of estimated maintenance.");
  });
export type Profile = z.infer<typeof profile>;
export function bmr(p: Profile) {
  return (
    10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "Male" ? 5 : -161)
  );
}
export function maintenance(p: Profile) {
  return bmr(p) * activity[p.activity];
}
export const nutrients = z
  .partialRecord(
    z.enum(keys as [(typeof keys)[number]]),
    num(100000000, 0).nullable(),
  )
  .transform((v) => values((k) => v[k] ?? null));
export const food = z
  .object({
    id: str,
    name: str,
    aliases: note,
    category: str,
    source: str,
    external: note,
    state: str,
    diet: z.enum([...diets, "Unknown"]),
    updated: day,
    servings: z.array(z.object({ unit: str, grams: num(100000) })).max(25),
    nutrients,
  })
  .refine(
    (f) =>
      Object.values(f.nutrients).some((v) => v != null) &&
      new Set(["g", "oz", ...f.servings.map((s) => s.unit.toLowerCase())])
        .size ===
        2 + f.servings.length &&
      (["fat", "protein", "carbs", "sugar", "fibre"] as const).every(
        (k) => (f.nutrients[k] ?? 0) <= 101,
      ) &&
      (f.nutrients.energy ?? 0) <= 1000,
    "Check nutrition per 100 g",
  );
export type Food = z.infer<typeof food>;
const portion = z.object({ food, grams: num(100000) });
export type Portion = z.infer<typeof portion>;
const recipe = z.object({
  name: str,
  ingredients: z.array(portion).min(1).max(80),
  yield: num(100000),
  servings: num(1000, 1).int(),
});
export type Recipe = z.infer<typeof recipe>;
export const measures = [
  "weight",
  "waist",
  "chest",
  "hip",
  "arm",
  "thigh",
] as const;
export const schemas = {
  profiles: profile,
  foods: food,
  recipes: recipe,
  food_favourites: food,
  diary_entries: portion.extend({ date: day, meal: str.max(48) }),
  diary_days: z.object({ date: day }),
  hydration_logs: z.object({ date: day, ml: num(5000, 1) }),
  sleep_logs: z
    .object({
      date: day,
      bed: z.iso.time({ precision: -1 }),
      wake: z.iso.time({ precision: -1 }),
      quality: num(5, 1).int().optional(),
      notes: note,
    })
    .refine((v) => v.bed !== v.wake, "Choose distinct sleep times"),
  workout_sessions: z.object({
    date: day,
    name: str,
    duration: num(1440),
    notes: note,
    exercises: z
      .array(
        z.object({
          name: str,
          sets: num(500, 1).int(),
          reps: num(10000, 1).int(),
          weight: num(1500, 0),
        }),
      )
      .min(1)
      .max(100),
  }),
  body_measurements: z
    .object({
      date: day,
      notes: note,
      ...(Object.fromEntries(
        measures.map((k) => [k, num(600).optional()]),
      ) as Record<(typeof measures)[number], z.ZodOptional<z.ZodNumber>>),
    })
    .refine(
      (v) => measures.some((k) => v[k] != null),
      "Enter at least one measurement",
    ),
};
export type Table = keyof typeof schemas;
export const tables = Object.keys(schemas) as Table[];
export type Payload<T extends Table> = z.output<(typeof schemas)[T]>;
export type Row<T extends Table> = {
  id: string;
  data: Payload<T>;
  created_at: string;
  updated_at: string;
};
export type Store = { [K in Table]: Row<K>[] };
export const mutation = z.object({
  table: z.enum(tables as [Table, ...Table[]]),
  id: z.uuid().optional(),
  remove: z.boolean().optional(),
  items: z.array(z.unknown()).max(100).default([]),
});
export type Save = <T extends Table>(
  table: T,
  data: Payload<T> | Payload<T>[] | null,
  id?: string,
  created?: (id: string) => void,
) => Promise<boolean>;
