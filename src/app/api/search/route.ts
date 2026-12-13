import { database, failure, key, url, sameSite } from "@/lib/supabase";
import { z } from "zod";
import { food, type Food } from "@/lib/model";
import { usda, values, type Key } from "@/lib/nutrition/data";
const cache = new Map<string, { until: number; foods: Food[] }>(),
  last = new Map<string, number>();
const off: Partial<Record<Key, string>> = {
  energy: "energy-kcal",
  protein: "proteins",
  fat: "fat",
  sugar: "sugars",
  sat: "saturated-fat",
  fibre: "fiber",
  sodium: "sodium",
  added: "added-sugars",
  trans: "trans-fat",
  mono: "monounsaturated-fat",
  poly: "polyunsaturated-fat",
};
async function lookup(q: string, source: string) {
  const isUS = source === "USDA",
    params = new URLSearchParams(
      isUS
        ? { query: q, pageSize: "15" }
        : {
            search_terms: q,
            search_simple: "1",
            action: "process",
            json: "1",
            page_size: "12",
            fields:
              "product_name,code,nutriments,nutrition_data_per,product_quantity_unit",
          },
    );
  if (isUS)
    for (const t of ["Foundation", "SR Legacy", "Survey (FNDDS)"])
      params.append("dataType", t);
  const response = await fetch(
    (isUS
      ? "https://api.nal.usda.gov/fdc/v1/foods/search?"
      : "https://world.openfoodfacts.org/cgi/search.pl?") + params,
    {
      headers: {
        "User-Agent": "CroMate/1.0 (nutrition diary; web)",
        ...(isUS ? { "X-Api-Key": process.env.USDA_API_KEY! } : {}),
      },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8500),
    },
  );
  if (!response.ok) throw Error();
  const json = await response.json(),
    results: Food[] = [];
  for (const r of (isUS ? json.foods : json.products) || []) {
    if (
      !isUS &&
      (r.nutrition_data_per !== "100g" ||
        ["ml", "l", "cl"].includes(r.product_quantity_unit))
    )
      continue;
    if (!(isUS ? r.fdcId : r.code)) continue;
    const id = String(isUS ? r.fdcId : r.code);
    const nutrients = isUS
      ? usda(
          (k) =>
            r.foodNutrients?.find(
              (n: { nutrientId: number }) => n.nutrientId === k,
            )?.value,
        )
      : values((k) => {
          const v = off[k] && r.nutriments?.[off[k] + "_100g"];
          return typeof v === "number" ? v * (k === "sodium" ? 1000 : 1) : null;
        });
    const parsed = food.safeParse({
      id: source + "-" + id,
      name: isUS ? r.description : r.product_name,
      external: id,
      source,
      category: isUS ? r.foodCategory || "Generic" : "Packaged",
      aliases: "",
      diet: "Unknown",
      state: "Check label",
      updated: new Date().toISOString().slice(0, 10),
      servings: [],
      nutrients,
    });
    if (parsed.success) results.push(parsed.data);
  }
  return results;
}
export async function POST(req: Request) {
  if (!url || !key || !sameSite(req)) return failure("Sign in first", 401);
  const {
    data: { user },
  } = await (await database()).auth.getUser();
  if (!user) return failure("Sign in first", 401);
  const input = z
    .object({
      q: z.string().trim().min(2).max(90),
      source: z.enum(["USDA", "Open Food Facts"]),
    })
    .safeParse(await req.json().catch(() => null));
  if (!input.success) return failure("Enter 2–90 characters");
  const { q, source } = input.data,
    k = source + ":" + q.toLowerCase(),
    now = Date.now(),
    hit = cache.get(k);
  if (hit && hit.until > now) return Response.json(hit.foods);
  if (source === "USDA" && !process.env.USDA_API_KEY)
    return failure("USDA search needs an API key. Try the library.");
  const bucket = source === "USDA" ? user.id : "off";
  if ((last.get(bucket) ?? 0) > now)
    return failure("Please wait a few seconds before searching again.", 429);
  last.set(bucket, now + (source === "USDA" ? 4000 : 6500));
  try {
    const foods = await lookup(q, source);
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(k, { until: now + 3600000, foods });
    return Response.json(foods);
  } catch {
    return failure("Provider busy or unavailable. Try the library.", 503);
  }
}
