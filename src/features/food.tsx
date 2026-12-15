import { useState, useRef, useLayoutEffect } from "react";
import {
  matchScore,
  templates,
  templateParts,
  searchFoods,
  type Template,
  providerQuery,
} from "@/lib/food-search";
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
function Picker({
  choose,
  ingredient = false,
}: {
  choose: (f: Food) => void;
  ingredient?: boolean;
}) {
  const { db, foods, save } = useApp();
  const [q, set] = useState(""),
    [source, select] = useState("Library"),
    [remote, results] = useState<Food[]>([]),
    [status, message] = useState("");
  const [draft, build] = useState<Template>(),
    request = useRef(0);
  function setSource(s: string) {
    request.current++;
    select(s);
    results([]);
    message("");
  }
  const fav = db.food_favourites,
    recent = db.diary_entries.slice(0, 8).map((r) => r.data.food),
    items =
      source === "Library"
        ? [...fav.map((r) => r.data), ...recent, ...foods]
        : source === "Recipes"
          ? foods.filter((f) => f.category === "Recipe")
          : source === "Favourites"
            ? fav.map((r) => r.data)
            : source === "Recent"
              ? db.diary_entries.map((r) => r.data.food)
              : null;
  const list = items ? searchFoods(items, q) : remote;
  const matches =
    !ingredient && source === "Library" && q.trim()
      ? templates.filter((t) => matchScore(t.name + " " + t.aliases, q))
      : [];
  return (
    <div className="stack">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (items) return;
          const id = ++request.current;
          message("Searching…");
          results([]);
          try {
            const response = await fetch("/api/search", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ q: providerQuery(q), source }),
            });
            const data = await response.json();
            if (request.current !== id) return;
            if (response.ok) {
              results(data);
              message(data.length ? "" : "No compatible results.");
            } else message(data.error);
          } catch {
            if (request.current === id)
              message("Unable to search right now. Try the library.");
          }
        }}
      >
        <div className="flex gap-2 items-end">
          <label className="grow">
            Search food
            <input
              placeholder="Curd, thayir, தயிர்…"
              type="search"
              value={q}
              onChange={(e) => {
                request.current++;
                message("");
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
          items={[
            "Library",
            "Recipes",
            "Recent",
            "Favourites",
            "USDA",
            "Open Food Facts",
          ]}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        <div
          role="group"
          aria-label="Quick sources"
          className="tabs categories"
        >
          {["Library", "Recent", "Favourites", "Recipes"].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={source === s}
              onClick={() => setSource(s)}
            >
              {s}
            </button>
          ))}
        </div>
        {source === "Library" && (
          <small>Search in English, Tamil or Tanglish · தயிர் / thayir</small>
        )}
      </form>
      {!items && (
        <small role="status">
          {source === "Open Food Facts"
            ? "Open Food Facts · ODbL. Verify per 100 g on the package. "
            : ""}
          Search sends “{providerQuery(q) || "your query"}” to {source}.{" "}
          {status}
        </small>
      )}
      {matches.map((t) => (
        <button key={t.name} className="template" onClick={() => build(t)}>
          {t.name} · Build recipe
          <small>Estimate using your ingredient weights</small>
        </button>
      ))}
      {draft && (
        <Builder
          row={null}
          template={draft}
          close={() => build(undefined)}
          onSaved={choose}
        />
      )}
      {!list.length && items && !matches.length && (
        <div className="stack">
          <p>No matches here. Try another source or build a weighed recipe.</p>
          {q.trim() && (
            <Button variant="outline" onClick={() => select("USDA")}>
              Try USDA for “{providerQuery(q)}”
            </Button>
          )}
        </div>
      )}
      <div className="list">
        {list.map((f) => {
          const star = fav.find((r) => r.data.id === f.id);
          return (
            <div key={f.id} className="row line">
              <button className="text-left grow" onClick={() => choose(f)}>
                <strong>{f.name}</strong>
                <small>
                  {f.state} · {f.source} · {fmt(f.nutrients.energy)} kcal / 100
                  g{recent.some((r) => r.id === f.id) ? " · Recent" : ""}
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
    initial = entry?.data.food ?? options.food,
    serving =
      !entry &&
      options.grams == null &&
      initial?.category === "Recipe" &&
      initial.servings.some((s) => s.unit === "serving");
  const [f, pick] = useState(initial),
    [qty, set] = useState(
      String(entry?.data.grams ?? options.grams ?? (serving ? 1 : 100)),
    ),
    [meal, setMeal] = useState(entry?.data.meal ?? options.meal ?? "Breakfast"),
    [unit, select] = useState(serving ? "serving" : "g");
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    if (!f || initial) return;
    const sheet = form.current?.closest(".sheet");
    sheet?.scrollTo(0, 0);
    form.current
      ?.querySelector<HTMLInputElement>("input")
      ?.focus({ preventScroll: true });
  }, [f, initial]);
  const grams =
    Number(qty) *
    (f?.servings.find((s) => s.unit === unit)?.grams ??
      (unit === "oz" ? 28.349523125 : 1));
  const n =
    f && grams > 0 && Number.isFinite(grams) ? scale(f.nutrients, grams) : null;
  return (
    <Sheet title={entry ? "Edit entry" : "Add food"} close={close}>
      {!f ? (
        <Picker
          choose={(food) => {
            const previous = db.diary_entries.find(
              (r) => r.data.food.id === food.id,
            );
            if (previous) {
              set(String(previous.data.grams));
              if (!options.meal) setMeal(previous.data.meal);
            } else if (food.category === "Recipe") {
              select("serving");
              set("1");
            }
            pick(food);
          }}
        />
      ) : (
        <form
          ref={form}
          className="stack logForm"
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
              inputMode="decimal"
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
            <div
              className="tabs mealOptions weights"
              role="group"
              aria-label="Quick weights"
            >
              {[50, 100, 150, 200].map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={unit === "g" && Number(qty) === g}
                  onClick={() => {
                    select("g");
                    set(String(g));
                  }}
                >
                  {g} g
                </button>
              ))}
            </div>
            <Field
              label="Meal"
              name="meal"
              list="meals"
              value={meal}
              onChange={(e) => setMeal(e.target.value)}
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
              defaultValue={entry?.data.date ?? date}
              required
            />
          </div>
          <div className="tabs mealOptions">
            {meals.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={meal === m}
                onClick={() => setMeal(m)}
              >
                {m}
              </button>
            ))}
          </div>
          {n && (
            <>
              <div className="preview" role="status">
                <strong>
                  {fmt(grams)} g · {fmt(n.energy)} kcal
                </strong>
                <small>
                  Protein {fmt(n.protein)} g · Carbs {fmt(n.carbs)} g · Fat{" "}
                  {fmt(n.fat)} g
                </small>
              </div>
              <Button className="logAction">
                {entry ? "Save entry" : "Add to diary"}
              </Button>
              <details>
                <summary>
                  Nutrition · {keys.filter((k) => n[k] != null).length} of{" "}
                  {keys.length} reported
                </summary>
                <Facts n={n} />
                <small>
                  — means this value was not reported. A measured zero appears
                  as 0.
                </small>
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
    [editing, edit] = useState<Row<"recipes"> | null>(),
    [draft, build] = useState<Template>();
  return (
    <>
      <div className="row">
        <h1>Recipes</h1>
        <Button onClick={() => edit(null)}>
          <Plus /> New recipe
        </Button>
      </div>
      <details className="panel">
        <summary>South Indian recipe templates</summary>
        <div className="fields">
          {templates.map((t) => (
            <button
              key={t.name}
              className="template"
              onClick={() => {
                build(t);
                edit(null);
              }}
            >
              {t.name}
            </button>
          ))}
        </div>
      </details>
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
        <Builder
          row={editing}
          template={draft}
          close={() => {
            edit(undefined);
            build(undefined);
          }}
        />
      )}
    </>
  );
}
function Builder({
  row,
  close,
  template,
  onSaved,
}: {
  row: Row<"recipes"> | null;
  close: () => void;
  template?: Template;
  onSaved?: (food: Food) => void;
}) {
  const { save, foods, today } = useApp();
  const [parts, change] = useState<Portion[]>(
      () =>
        row?.data.ingredients ||
        (template ? templateParts(template, foods) : []),
    ),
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
            if (
              await save("recipes", recipe, row?.id, (id) =>
                onSaved?.(recipeFood(recipe, id, today)),
              )
            ) {
              close();
            }
          }}
        >
          <Field
            name="name"
            label="Recipe name"
            defaultValue={row?.data.name ?? template?.name}
            required
          />
          {template && (
            <p>
              Estimated recipe. Review the suggested ingredients, add anything
              missing and enter measured weights. Match the raw or cooked state.{" "}
              {templateParts(template, foods).length < template.ids.length
                ? "Some source foods are missing. Update the seed before using this template."
                : ""}
            </p>
          )}
          {parts.map((p, i) => (
            <div className="row" key={i}>
              <span className="grow">
                {p.food.name}
                <small>
                  {p.food.source} {p.food.external}
                </small>
              </span>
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
          <Button
            disabled={
              !valid ||
              !!(
                template &&
                templateParts(template, foods).length < template.ids.length
              )
            }
          >
            Save recipe
          </Button>
        </form>
      </div>
      {adding && (
        <>
          <Button variant="outline" onClick={() => show(false)}>
            Back to recipe
          </Button>
          <Picker
            ingredient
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
