import { database, failure, key, url, sameSite } from "@/lib/supabase";
import { z } from "zod";
import { type Food } from "@/lib/model";
import { lookup } from "@/lib/providers";
const cache = new Map<string, { until: number; foods: Food[] }>(),
  last = new Map<string, number>();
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
  for (const [id, until] of last) if (until <= now) last.delete(id);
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
