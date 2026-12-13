import { useState } from "react";
import { Heart, Plus, Search, X, ChevronRight } from "lucide-react";
import { Button, Field, Select, Sheet } from "@/components/ui";
import { useApp, type Log } from "@/components/context";
import {
  type Row,
  type Food,
  type Portion,
  food as validate,
  diets,
} from "@/lib/model";
import { aggregate, fmt, recipeFood, scale } from "@/lib/nutrition/engine";
import { type Values, definitions, keys, values } from "@/lib/nutrition/data";

export const meals = ["Breakfast", "Lunch", "Dinner", "Snacks"];
function Facts({ n }: { n: Values }) {
  return (
    <div className="facts">
      {keys.map((k) => (
        <div className="row" key={k}>
          <span>{definitions[k][0]}</span>
          <strong>
            {fmt(n[k])} {definitions[k][1]}
          </strong>
        </div>
      ))}
    </div>
  );
}
function Picker({ choose }: { choose: (f: Food) => void }) {
  const { db, foods, save } = useApp();
  const [q, set] = useState(""),
    [source, select] = useState("Library"),
    [remote, results] = useState<Food[]>([]),
    [status, message] = useState("");
  const fav = db.food_favourites,
    items =
      source === "Library"
        ? foods
        : source === "Favourites"
          ? fav.map((r) => r.data)
          : source === "Recent"
            ? db.diary_entries.map((r) => r.data.food)
            : null;
  const list = items
    ? Array.from(
        new Map(
          items
            .filter((f) =>
              [f.name, f.aliases, f.category]
                .join(" ")
                .toLowerCase()
                .includes(q.trim().toLowerCase()),
            )
            .map((f) => [f.id, f]),
        ).values(),
      )
    : remote;
  return (
    <div className="stack">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (items) return;
          message("Searching…");
          results([]);
          try {
            const response = await fetch("/api/search", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ q, source }),
            });
            const data = await response.json();
            if (response.ok) {
              results(data);
              message(data.length ? "" : "No compatible results.");
            } else message(data.error);
          } catch {
            message("Unable to search right now.");
          }
        }}
      >
        <div className="flex gap-2 items-end">
          <label className="grow">
            Search food
            <input
              placeholder="Rice, curd, chapati…"
              type="search"
              value={q}
              onChange={(e) => {
                set(e.target.value);
                results([]);
              }}
            />
          </label>
          <Button aria-label="Search">
            <Search />
          </Button>
        </div>
        <Select
          label="Source"
          items={["Library", "Recent", "Favourites", "USDA", "Open Food Facts"]}
          value={source}
          onChange={(e) => {
            select(e.target.value);
            results([]);
            message("");
          }}
        />
      </form>
      {!items && (
        <small>
          {source === "Open Food Facts"
            ? "Open Food Facts · ODbL. Verify per 100 g on the package. "
            : ""}
          Search sends your query to {source}. {status}
        </small>
      )}
      {!list.length && items && (
        <p>
          No matches. Try another source, create a food or build a weighed
          recipe.
        </p>
      )}
      <div className="list">
        {list.slice(0, 80).map((f) => {
          const star = fav.find((r) => r.data.id === f.id);
          return (
            <div key={f.id} className="row line">
              <button className="text-left grow" onClick={() => choose(f)}>
                <strong>{f.name}</strong>
                <small>
                  {f.source} · {fmt(f.nutrients.energy)} kcal / 100 g
                </small>
              </button>
              <button
                aria-label={"Favourite " + f.name}
                aria-pressed={!!star}
                className="icon"
                onClick={() =>
                  save("food_favourites", star ? null : f, star?.id)
                }
              >
                <Heart fill={star ? "currentColor" : "none"} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
export function FoodPage() {
  const { log, go } = useApp(),
    [custom, show] = useState(false);
  return (
    <>
      <div className="row">
        <h1>Food library</h1>
        <Button onClick={() => show(true)}>
          <Plus /> Custom food
        </Button>
      </div>
      <section className="panel stack">
        <Picker choose={(food) => log({ food })} />
      </section>
      <button className="panel text-left" onClick={() => go("recipes")}>
        Making idli, dosa, pongal, upma, sambar, rasam, dal or paneer? Build a
        recipe from your ingredients →
      </button>
      {custom && <Custom close={() => show(false)} />}
    </>
  );
}
function Custom({ close }: { close: () => void }) {
  const { today, save, log } = useApp(),
    [error, set] = useState("");
  return (
    <Sheet title="Create food" close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget)),
            grams = Number(d.grams);
          const n = values((k) => (d[k] ? Number(d[k]) : null));
          const result = validate.safeParse({
            ...d,
            id: crypto.randomUUID(),
            updated: today,
            source: "Custom label",
            external: "",
            servings: grams ? [{ unit: d.unit || "serving", grams }] : [],
            nutrients:
              d.basis === "Per serving" && grams ? scale(n, 10000 / grams) : n,
          });
          if (d.basis === "Per serving" && !grams) {
            set("Enter serving weight.");
            return;
          }
          if (!result.success) {
            set("Check your label values and enter at least one nutrient.");
            return;
          }
          if (await save("foods", result.data)) {
            close();
            log({ food: result.data });
          }
        }}
      >
        <Field name="name" label="Food name" required />
        <Field label="Alternative names" name="aliases" />
        <div className="fields">
          <Field
            label="Category"
            name="category"
            defaultValue="Personal"
            required
          />
          <Select
            label="State"
            name="state"
            items={["As sold", "Cooked", "Raw"]}
          />
          <Select
            label="Suitable diet"
            name="diet"
            items={["Unknown", ...diets]}
          />
          <Select
            label="Label basis"
            name="basis"
            items={["Per 100 g", "Per serving"]}
          />
          <Field
            label="Serving weight · g"
            name="grams"
            type="number"
            min=".01"
            step="any"
          />
          <Field label="Serving name" name="unit" placeholder="piece" />
        </div>
        <p>
          Leave unavailable values blank. Match the units and equivalents
          exactly.
        </p>
        <div className="fields">
          {keys.map((k) => (
            <Field
              key={k}
              name={k}
              label={definitions[k].slice(0, 2).join(" · ")}
              type="number"
              min="0"
              step="any"
            />
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <Button>Save food</Button>
      </form>
    </Sheet>
  );
}
export function Logger({
  options,
  close,
}: {
  options: Log;
  close: () => void;
}) {
  const { db, save, date } = useApp(),
    entry = options.entry,
    initial = entry?.data.food ?? options.food;
  const [f, pick] = useState(initial),
    [qty, set] = useState(String(entry?.data.grams ?? 100)),
    [unit, select] = useState("g");
  const grams =
    Number(qty) *
    (f?.servings.find((s) => s.unit === unit)?.grams ??
      (unit === "oz" ? 28.349523125 : 1));
  const n =
    f && grams > 0 && Number.isFinite(grams) ? scale(f.nutrients, grams) : null;
  return (
    <Sheet title={entry ? "Edit entry" : "Add food"} close={close}>
      {!f ? (
        <Picker choose={pick} />
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            if (
              await save(
                "diary_entries",
                { date: String(d.date), meal: String(d.meal), food: f, grams },
                entry?.id,
              )
            )
              close();
          }}
        >
          <div>
            <h2>{f.name}</h2>
            <small>
              {f.category} · {f.state} · {f.source} {f.external} · {f.updated}
            </small>
          </div>
          <div className="fields">
            <Field
              label="Quantity"
              type="number"
              value={qty}
              step="any"
              min=".01"
              required
              onChange={(e) => set(e.target.value)}
            />
            <Select
              label="Unit"
              value={unit}
              onChange={(e) => {
                select(e.target.value);
                set(e.target.value === "g" ? "100" : "1");
              }}
              items={["g", "oz", ...f.servings.map((s) => s.unit)]}
            />
            <Field
              label="Meal"
              name="meal"
              list="meals"
              defaultValue={entry?.data.meal ?? options.meal ?? "Breakfast"}
              required
              maxLength={48}
            />
            <datalist id="meals">
              {Array.from(
                new Set([
                  ...meals,
                  ...db.diary_entries.map((r) => r.data.meal),
                ]),
              ).map((m) => (
                <option key={m}>{m}</option>
              ))}
            </datalist>
            <Field
              label="Date"
              name="date"
              type="date"
              defaultValue={date}
              required
            />
          </div>
          {n && (
            <>
              <div className="panel">
                <strong>
                  {fmt(grams)} g · {fmt(n.energy)} kcal
                </strong>
                <small>
                  Protein {fmt(n.protein)} g · Carbs {fmt(n.carbs)} g · Fat{" "}
                  {fmt(n.fat)} g
                </small>
              </div>
              <Button>{entry ? "Save entry" : "Add to diary"}</Button>
              <details>
                <summary>
                  Nutrition · {keys.filter((k) => n[k] != null).length} of{" "}
                  {keys.length} reported
                </summary>
                <Facts n={n} />
              </details>
            </>
          )}
        </form>
      )}
    </Sheet>
  );
}
export function Recipes() {
  const { db, log } = useApp(),
    [editing, edit] = useState<Row<"recipes"> | null>();
  return (
    <>
      <div className="row">
        <h1>Recipes</h1>
        <Button onClick={() => edit(null)}>
          <Plus /> New recipe
        </Button>
      </div>
      {!db.recipes.length && (
        <section className="panel">
          Weigh your ingredients and the finished dish to estimate nutrition per
          serving.
        </section>
      )}
      {db.recipes.map((r) => (
        <div key={r.id} className="panel row">
          <button className="text-left" onClick={() => edit(r)}>
            <h2>{r.data.name}</h2>
            <small>
              {r.data.servings} servings · {fmt(r.data.yield)} g · Edit
            </small>
          </button>
          <Button
            onClick={() =>
              log({ food: recipeFood(r.data, r.id, r.updated_at.slice(0, 10)) })
            }
          >
            Log <ChevronRight />
          </Button>
        </div>
      ))}
      {editing !== undefined && (
        <Builder row={editing} close={() => edit(undefined)} />
      )}
    </>
  );
}
function Builder({
  row,
  close,
}: {
  row: Row<"recipes"> | null;
  close: () => void;
}) {
  const { save } = useApp();
  const [parts, change] = useState<Portion[]>(row?.data.ingredients || []),
    [adding, show] = useState(false),
    [weight, weigh] = useState(String(row?.data.yield ?? "")),
    [servings, set] = useState(String(row?.data.servings ?? 1)),
    [error, warn] = useState("");
  const valid =
    parts.length &&
    parts.every((p) => p.grams > 0) &&
    +weight > 0 &&
    +servings >= 1;
  const total = valid ? aggregate(parts) : null,
    known = total
      ? values((k) => (total.count[k] === total.size ? total.sum[k]! : null))
      : null;
  return (
    <Sheet title={row ? "Edit recipe" : "New recipe"} close={close}>
      <div hidden={adding}>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const recipe = {
              name: String(new FormData(e.currentTarget).get("name")),
              ingredients: parts,
              yield: +weight,
              servings: +servings,
            };
            try {
              validate.parse(recipeFood(recipe, "preview", "2000-01-01"));
            } catch {
              warn(
                "Check ingredient coverage and final weight. At least one nutrient needs complete data.",
              );
              return;
            }
            if (await save("recipes", recipe, row?.id)) close();
          }}
        >
          <Field
            name="name"
            label="Recipe name"
            defaultValue={row?.data.name}
            required
          />
          {parts.map((p, i) => (
            <div className="row" key={i}>
              <span className="grow">{p.food.name}</span>
              <Field
                label="Grams"
                className="smallInput"
                type="number"
                min=".01"
                step="any"
                required
                value={p.grams || ""}
                onChange={(e) =>
                  change(
                    parts.map((v, j) =>
                      i === j ? { ...v, grams: +e.target.value } : v,
                    ),
                  )
                }
              />
              <button
                type="button"
                className="icon"
                aria-label="Remove ingredient"
                onClick={() => change(parts.filter((_, j) => i !== j))}
              >
                <X />
              </button>
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => show(true)}>
            Add ingredient
          </Button>
          <div className="fields">
            <Field
              label="Cooked yield · g"
              type="number"
              min=".01"
              step="any"
              required
              value={weight}
              onChange={(e) => weigh(e.target.value)}
            />
            <Field
              label="Servings"
              type="number"
              min="1"
              required
              value={servings}
              onChange={(e) => set(e.target.value)}
            />
          </div>
          {known && (
            <>
              <p>
                Estimated · {fmt(+weight / +servings)} g per serving. Missing
                ingredient values leave that nutrient unknown. No retention
                adjustments.
              </p>
              {Object.entries({
                "Entire dish": known,
                "Per serving": scale(known, 100 / +servings),
                "Per 100 g": scale(known, 10000 / +weight),
              }).map(([label, n]) => (
                <details key={label}>
                  <summary>
                    {label} · {fmt(n.energy)} kcal
                  </summary>
                  <Facts n={n} />
                </details>
              ))}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <Button disabled={!valid}>Save recipe</Button>
        </form>
      </div>
      {adding && (
        <>
          <Button variant="outline" onClick={() => show(false)}>
            Back to recipe
          </Button>
          <Picker
            choose={(food) => {
              change([...parts, { food, grams: 100 }]);
              show(false);
            }}
          />
        </>
      )}
    </Sheet>
  );
}
