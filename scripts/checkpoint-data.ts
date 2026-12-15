import {
  food,
  profile,
  schemas,
  type Payload,
  type Table,
} from "../src/lib/model";
import { recipeFood } from "../src/lib/nutrition/engine";

// Synthetic identifiers, actual nutrition from the seeded cooked rice record.
export function checkpointData(rice: unknown) {
  const marker = "CroMate QA " + crypto.randomUUID();
  const date = "2026-12-14";
  const sample = food.parse({
    ...food.parse(rice),
    name: marker,
    id: crypto.randomUUID(),
    source: "Custom label",
    external: "",
  });
  const recipe = schemas.recipes.parse({
    name: marker,
    ingredients: [{ food: sample, grams: 100 }],
    yield: 100,
    servings: 2,
  });
  return {
    profiles: profile.parse({
      name: marker,
      age: 30,
      sex: "Female",
      height: 165,
      weight: 60,
      activity: "Sedentary",
      goal: "Maintain weight",
      diet: "Vegetarian",
      modules: ["workouts", "sleep", "hydration"],
      zone: "Asia/Kolkata",
      units: "Metric",
      theme: "Dark",
      special: false,
      adjust: 5,
      protein: 20,
      fat: 30,
    }),
    foods: sample,
    food_favourites: sample,
    recipes: recipe,
    diary_entries: {
      date,
      food: recipeFood(recipe, crypto.randomUUID(), date),
      grams: 50,
      meal: "Lunch",
    },
    diary_days: { date },
    workout_sessions: {
      date,
      name: marker,
      duration: 10,
      notes: marker,
      exercises: [{ name: "Squat", sets: 2, reps: 5, weight: 0 }],
    },
    sleep_logs: { date, bed: "23:00", wake: "07:00", notes: marker },
    hydration_logs: { date, ml: 250 },
    body_measurements: { date, weight: 60, notes: marker },
  } satisfies { [T in Table]: Payload<T> };
}
