import { database, failure, key, url, sameSite } from "@/lib/supabase";
import { mutation, schemas, tables } from "@/lib/model";
const bad = () =>
  failure("Could not save. Check your entries and try again.", 409);
async function session() {
  if (!url || !key) return null;
  const db = await database();
  const {
    data: { user },
  } = await db.auth.getUser();
  return user ? { db, user } : null;
}
export async function GET(req: Request) {
  const s = await session();
  if (!s) return failure("Sign in again.", 401);
  const { db, user } = s,
    exporting = new URL(req.url).searchParams.has("export");
  try {
    const result = await Promise.all(
      tables.map(async (table) => {
        const rows = [];
        for (let i = 0; ; i += 250) {
          let query = db
            .from(table)
            .select("id,data,created_at,updated_at")
            .order("created_at", { ascending: false })
            .order("id")
            .range(i, i + 249);
          if (exporting) query = query.eq("user_id", user.id);
          const { data, error } = await query;
          if (error) throw error;
          rows.push(
            ...data.map((r) => ({ ...r, data: schemas[table].parse(r.data) })),
          );
          if (data.length < 250) break;
        }
        return [table, rows];
      }),
    );
    return Response.json(Object.fromEntries(result), {
      headers: {
        "Cache-Control": "private, no-store",
        "X-CroMate-Account": user.id,
        ...(exporting
          ? { "Content-Disposition": 'attachment; filename="cromate.json"' }
          : {}),
      },
    });
  } catch {
    return failure(
      "Unable to load your records. Check the migration and connection.",
      503,
    );
  }
}
export async function POST(req: Request) {
  if (!sameSite(req)) return failure("Invalid origin", 403);
  const s = await session();
  if (!s) return failure("Sign in again.", 401);
  const { db, user } = s;
  if (req.headers.get("X-CroMate-Account") !== user.id)
    return failure("Account changed. Reload your diary.", 401);
  const input = mutation.safeParse(await req.json().catch(() => null));
  if (!input.success) return bad();
  const { table, id, items, remove } = input.data;
  const target = db.from(table);
  if (remove && id) {
    const result = await target
      .delete()
      .eq("user_id", user.id)
      .eq("id", id)
      .select("id")
      .single();
    return result.error ? bad() : Response.json({ id });
  }
  if (!items.length || (id && items.length !== 1)) return bad();
  const rows = [];
  for (const item of items) {
    const parsed = schemas[table].safeParse(item);
    if (!parsed.success) return failure(parsed.error.issues[0].message);
    rows.push({ user_id: user.id, data: parsed.data });
  }
  const q = id
    ? target.update({ data: rows[0].data }).eq("id", id).eq("user_id", user.id)
    : target.insert(rows);
  const result = await q.select("id,data,created_at,updated_at");
  return result.error || !result.data.length
    ? bad()
    : Response.json(result.data);
}
