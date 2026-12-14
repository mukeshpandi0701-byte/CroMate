import { food, type Food } from "./model";
import { usda, values, type Key } from "./nutrition/data";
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
export async function lookup(
  q: string,
  source: string,
  apiKey = process.env.USDA_API_KEY,
) {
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
  const response = await fetch(
    isUS
      ? "https://api.nal.usda.gov/fdc/v1/foods/search"
      : "https://world.openfoodfacts.org/cgi/search.pl?" + params,
    {
      method: isUS ? "POST" : "GET",
      body: isUS
        ? JSON.stringify({
            query: q,
            pageSize: 15,
            dataType: ["Foundation", "SR Legacy", "Survey (FNDDS)"],
          })
        : undefined,
      headers: {
        "User-Agent": "CroMate/1.0 (nutrition diary; web)",
        ...(isUS
          ? { "X-Api-Key": apiKey!, "Content-Type": "application/json" }
          : {}),
      },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok) throw new Error("HTTP "+response.status);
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
