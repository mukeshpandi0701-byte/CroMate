import { AnimatedValue } from "@/components/ui/progress";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Copy,
  Plus,
  Sunrise,
  Sun,
  Moon,
  Apple,
} from "lucide-react";
import { useApp } from "@/components/context";
import { Button, Field, Select, Sheet } from "@/components/ui";
import dynamic from "next/dynamic";
const Chart = dynamic(() => import("@/components/chart").then((m) => m.Chart), {
  loading: () => (
    <div style={{ height: 200 }} role="status">
      Loading chart…
    </div>
  ),
});
import { Remove } from "@/components/workspace";
import {
  aggregate,
  fmt,
  move,
  scale,
  status,
  suggested,
  sleepHours,
  waterTotal,
} from "@/lib/nutrition/engine";
import {
  type Key,
  definitions as defs,
  keys,
  macros,
  micros,
  kind,
} from "@/lib/nutrition/data";
import { meals } from "./food";
import type { Store } from "@/lib/model";
function total(rows: Store["diary_entries"]) {
  return aggregate(rows.map((r) => r.data));
}
function Metric({
  k,
  inspect,
  full = false,
}: {
  k: Key;
  inspect: (k: Key) => void;
  full?: boolean;
}) {
  const { daily: a, plan } = useApp(),
    v = a.sum[k],
    limit = plan.limits[k],
    goal = limit ?? plan.intake[k],
    pct = goal && v != null ? (100 * v) / goal : null;
  const label = status(k, a, plan);
  return (
    <button className="metric" onClick={() => inspect(k)}>
      <span className="row">
        <strong>
          {defs[k][0]}
          {limit ? " · limit" : ""}
        </strong>
        <span>
          {fmt(v)}
          {goal ? " / " + fmt(goal) : ""} {defs[k][1]}
          {!full && v != null && a.count[k] !== a.size ? " · partial" : ""}
        </span>
      </span>
      {goal && (
        <span className="track">
          <motion.span
            initial={{ width: 0 }}
            animate={{ width: Math.min(100, pct ?? 0) + "%" }}
          />
        </span>
      )}
      {full && (
        <small
          className={
            label.includes("limit") && label !== "Below limit" ? "warn" : ""
          }
        >
          {label} · {a.count[k]}/{a.size} foods
          {pct != null && goal
            ? " · " +
              fmt(pct) +
              "% · " +
              fmt(Math.max(0, goal - v!)) +
              " " +
              defs[k][1] +
              (limit ? " to limit" : " remaining")
            : ""}
        </small>
      )}
    </button>
  );
}
function Energy({ inspect }: { inspect: (k: Key) => void }) {
  const { daily: a, plan } = useApp(),
    goal = plan.intake.energy,
    v = a.sum.energy,
    pct = goal && v != null ? v / goal : null;
  return (
    <section className="panel">
      <h2>Calories</h2>
      <button className="energyRing" onClick={() => inspect("energy")}>
        <svg viewBox="0 0 180 180">
          <circle cx="90" cy="90" r="80" stroke="var(--border)" />
          {!!pct && (
            <motion.circle
              cx="90"
              cy="90"
              r="80"
              stroke="var(--accent)"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: Math.min(1, pct ?? 0) }}
              transition={{ duration: 0.75 }}
            />
          )}
        </svg>
        <span>
          <small>Consumed</small>
          {v == null ? <strong>—</strong> : <AnimatedValue key={v} value={v} />}
          <small>{goal ? "/ " + fmt(goal) : ""} kcal</small>
        </span>
      </button>
      <small className="text-center">
        {pct != null ? fmt(100 * pct) + "% of target · " : ""}
        {a.size
          ? a.count.energy + "/" + a.size + " foods reported"
          : "No foods logged yet"}
      </small>
    </section>
  );
}
function Overview() {
  const [k, set] = useState<Key>(),
    { go } = useApp();
  return (
    <div className="three overview">
      <Energy inspect={set} />
      {["Macros", "Micronutrients"].map((title, i) => (
        <section className="panel stack" key={title}>
          <button
            className="row"
            onClick={() => go(i ? "nutrition/micros" : "nutrition/macros")}
          >
            <h2>{title}</h2>
            <ArrowUpRight />
          </button>
          {(i
            ? (["iron", "calcium", "d", "b12"] as Key[])
            : macros.slice(1, 5)
          ).map((key) => (
            <Metric k={key} key={key} inspect={set} />
          ))}
        </section>
      ))}
      {k && <Breakdown k={k} close={() => set(undefined)} />}
    </div>
  );
}
function Breakdown({ k, close }: { k: Key; close: () => void }) {
  const { day, daily: a, foods, p, plan, log } = useApp(),
    unit = defs[k][1],
    goal = plan.intake[k],
    limit = plan.limits[k] ?? plan.upper[k];
  const suggestions =
    status(k, a, plan) === "Below reference" ? suggested(foods, k, p.diet) : [];
  return (
    <Sheet title={defs[k][0]} close={close}>
      <p>
        {fmt(a.sum[k])} {unit} · {status(k, a, plan)} · {a.count[k]}/{a.size}{" "}
        foods reported
      </p>
      <small>
        {goal
          ? "Daily reference " + fmt(goal) + " " + unit
          : "No intake target"}{" "}
        {limit
          ? " · " +
            (k === "sodium"
              ? "CDRR"
              : plan.upper[k]
                ? "Upper limit"
                : "Limit") +
            " " +
            fmt(limit) +
            " " +
            unit
          : ""}
      </small>
      {micros.includes(k) && goal && (
        <small>
          {plan.ear[k] != null ? (
            <>
              <a
                href="https://www.nin.res.in/rdabook/brief_note.pdf"
                target="_blank"
                rel="noreferrer"
              >
                ICMR-NIN 2020 · RDA
              </a>{" "}
              · EAR {fmt(plan.ear[k])} {unit}. Upper limit unavailable.
            </>
          ) : (
            <>
              Health Canada DRI · {kind(k)}
              {p.standard === "ICMR-NIN 2020" ? " · fallback" : ""}
            </>
          )}{" "}
          · {p.sex}, age {p.age}. Population references only.
        </small>
      )}
      {Array.from(new Set(day.map((r) => r.data.meal))).map((meal) => {
        const rows = day.filter((r) => r.data.meal === meal);
        return (
          <div key={meal}>
            <h2>
              {meal} · {fmt(total(rows).sum[k])} {unit}
            </h2>
            {rows.map((r) => (
              <div key={r.id} className="line row">
                <span>{r.data.food.name}</span>
                <strong>
                  {fmt(scale(r.data.food.nutrients, r.data.grams)[k])} {unit}
                </strong>
              </div>
            ))}
          </div>
        );
      })}
      {!!suggestions.length && (
        <>
          <h2>Sources in your library</h2>
          {suggestions.map((f) => (
            <button
              className="text-left"
              key={f.id}
              onClick={() => {
                close();
                log({ food: f });
              }}
            >
              {f.name} · {fmt(f.nutrients[k])} {unit} / 100 g
            </button>
          ))}
        </>
      )}
      <Trends initial={k} fixed />
    </Sheet>
  );
}
export function Trends({
  initial = "energy",
  fixed = false,
}: {
  initial?: Key;
  fixed?: boolean;
}) {
  const { db, date, plan } = useApp();
  const [k, select] = useState<Key>(initial),
    [range, set] = useState("7 days"),
    [start, from] = useState(move(date, -6)),
    [end, to] = useState(date);
  const last = range === "Custom" ? end : date,
    first = range === "Custom" ? start : move(last, 1 - parseInt(range));
  const days =
    Math.round((Date.parse(last) - Date.parse(first)) / 86400000) + 1;
  const goal = plan.limits[k] ?? plan.intake[k],
    unit = defs[k][1],
    valid = days >= 1 && days <= 366;
  const complete = new Set(db.diary_days.map((r) => r.data.date));
  const grouped = new Map<string, Store["diary_entries"]>();
  for (const row of db.diary_entries) {
    const d = row.data.date;
    if (d < first || d > last) continue;
    if (!grouped.has(d)) grouped.set(d, []);
    grouped.get(d)!.push(row);
  }
  const data = Array.from({ length: valid ? days : 0 }, (_, i) => {
    const date = move(first, i),
      a = total(grouped.get(date) ?? []);
    return {
      date,
      value: !a.size && complete.has(date) ? 0 : (a.sum[k] ?? null),
      partial: !complete.has(date) || a.count[k] !== a.size,
    };
  });
  const reported = data.filter((d) => !d.partial && d.value != null),
    avg = reported.length
      ? reported.reduce((s, d) => s + d.value!, 0) / reported.length
      : null;
  return (
    <section className="panel stack">
      <h2>{defs[k][0]} trends</h2>
      <div className="fields">
        {!fixed && (
          <label>
            Nutrient
            <select value={k} onChange={(e) => select(e.target.value as Key)}>
              {keys.map((k) => (
                <option key={k} value={k}>
                  {defs[k][0]}
                </option>
              ))}
            </select>
          </label>
        )}
        <Select
          label="Period"
          items={["1 day", "7 days", "30 days", "Custom"]}
          value={range}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {range === "Custom" && (
        <div className="fields">
          <Field
            label="From"
            type="date"
            value={start}
            onChange={(e) => from(e.target.value)}
          />
          <Field
            label="Through"
            type="date"
            value={end}
            onChange={(e) => to(e.target.value)}
          />
        </div>
      )}
      {!valid ? (
        <p>Select 1–366 days.</p>
      ) : (
        <>
          <Chart data={data} unit={unit} target={goal} />
          <small>
            Average {fmt(avg)} {unit} · {reported.length}/{days} complete days
            {goal
              ? " · dashed line = current " +
                (plan.limits[k] ? "limit " : "target ") +
                fmt(goal) +
                " " +
                unit
              : ""}
            . Bars include partial values. Mark days complete in Diary to
            include them in averages.
          </small>
          <details>
            <summary>Daily values & coverage</summary>
            {data.map((d) => (
              <div key={d.date} className="line row">
                <span>{d.date}</span>
                <span>
                  {fmt(d.value)} {unit} ·{" "}
                  {d.partial
                    ? d.value == null
                      ? "Unknown"
                      : "Partial"
                    : "Complete"}
                </span>
              </div>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
function MealList({ detail = false }: { detail?: boolean }) {
  const { day, log, go, save, date, db } = useApp();
  const previous = db.diary_entries.filter(
    (r) => r.data.date === move(date, -1),
  );
  return (
    <section className="panel">
      <div className="row">
        <h2>Meals</h2>
        <Button variant="ghost" onClick={() => log({})}>
          <Plus /> Add food
        </Button>
      </div>
      {Array.from(
        new Set([
          ...meals,
          ...day.map((r) => r.data.meal),
          ...previous.map((r) => r.data.meal),
        ]),
      ).map((meal, i) => {
        const rows = day.filter((r) => r.data.meal === meal),
          a = total(rows),
          Icon = [Sunrise, Sun, Moon, Apple][i] || Apple,
          copy = previous.filter((r) => r.data.meal === meal);
        return (
          <div className="line" key={meal}>
            <button
              className="row w-full"
              onClick={() => (detail ? log({ meal }) : go("diary"))}
            >
              <span className="flex gap-3 items-center">
                <Icon />
                {meal}
              </span>
              <span className="flex items-center gap-2">
                {rows.length
                  ? fmt(a.sum.energy) +
                    " kcal" +
                    (a.count.energy !== a.size ? " · partial" : "")
                  : "—"}
                {detail ? <Plus /> : <ChevronRight />}
              </span>
            </button>
            {detail &&
              rows.map((r) => (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="row line"
                >
                  <button
                    className="text-left grow"
                    onClick={() => log({ entry: r })}
                  >
                    {r.data.food.name}
                    <small>
                      {fmt(r.data.grams)} g ·{" "}
                      {fmt(scale(r.data.food.nutrients, r.data.grams).energy)}{" "}
                      kcal · Edit
                    </small>
                  </button>
                  <button
                    className="icon"
                    aria-label="Duplicate"
                    onClick={() => save("diary_entries", r.data)}
                  >
                    <Copy />
                  </button>
                  <Remove onClick={() => save("diary_entries", null, r.id)} />
                </motion.div>
              ))}
            {detail && !!copy.length && (
              <Button
                variant="ghost"
                onClick={() =>
                  save(
                    "diary_entries",
                    copy.map((r) => ({ ...r.data, date })),
                  )
                }
              >
                Copy yesterday’s {meal.toLowerCase()}
              </Button>
            )}
          </div>
        );
      })}
    </section>
  );
}
export function Diary() {
  const { date, save, db, day } = useApp(),
    done = db.diary_days.find((r) => r.data.date === date);
  return (
    <>
      <h1>Daily diary</h1>
      <Overview />
      <MealList detail />
      <Button
        variant="outline"
        onClick={() => save("diary_days", done ? null : { date }, done?.id)}
      >
        <Check />
        {done
          ? "Day complete · reopen"
          : day.length
            ? "Mark day complete"
            : "Confirm zero intake"}
      </Button>
    </>
  );
}
export function Dashboard() {
  const { p, day, daily: a, db, go, date, log } = useApp();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: p.zone,
    }).format(new Date()),
  );
  return (
    <>
      <div>
        <h1>
          Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"},{" "}
          {p.name.split(" ")[0]}.
        </h1>
        <button className="coverage" onClick={() => go("nutrition/micros")}>
          {day.length
            ? micros.filter((k) => a.count[k] === day.length).length +
              " of " +
              micros.length +
              " micronutrients reported by all logged foods."
            : "Explore your 29 micronutrients"}
          <ChevronRight />
        </button>
      </div>
      <Button className="mobile" onClick={() => log({})}>
        <Plus /> Add food
      </Button>
      <Overview />
      {!!p.modules.length && (
        <div className="lifestyleSummary">
          {p.modules.map((m) => {
            const water = db.hydration_logs.filter((r) => r.data.date === date),
              sleep = db.sleep_logs.filter((r) => r.data.date === date),
              work = db.workout_sessions.filter((r) => r.data.date === date);
            return (
              <button className="panel text-left" key={m} onClick={() => go(m)}>
                <h2 className="capitalize">{m}</h2>
                <p>
                  {m === "hydration"
                    ? fmt(
                        water.length
                          ? waterTotal(water.map((r) => r.data))
                          : null,
                      ) + " ml"
                    : m === "sleep"
                      ? fmt(
                          sleep.length
                            ? sleep.reduce(
                                (s, r) =>
                                  s + sleepHours(r.data.bed, r.data.wake),
                                0,
                              )
                            : null,
                        ) + " h"
                      : fmt(
                          work.length
                            ? work.reduce((s, r) => s + r.data.duration, 0)
                            : null,
                        ) + " min"}
                </p>
              </button>
            );
          })}
        </div>
      )}
      <div className="two">
        <MealList />
        <Trends />
      </div>
      <section className="panel">
        <h2>Recent foods</h2>
        {db.diary_entries.slice(0, 4).map((r) => (
          <button
            className="row line w-full text-left"
            key={r.id}
            onClick={() =>
              log({ food: r.data.food, grams: r.data.grams, meal: r.data.meal })
            }
          >
            <span>
              {r.data.food.name}
              <small>
                {fmt(r.data.grams)} g · {r.data.meal} · Repeat
              </small>
            </span>
            <Plus />
          </button>
        ))}
        {!db.diary_entries.length && <p>No foods logged yet.</p>}
      </section>
    </>
  );
}
export function Nutrition({ path }: { path: string }) {
  const { go, daily: a } = useApp(),
    [inspect, set] = useState<Key>(),
    reduced = useReducedMotion();
  const distribution = [a.sum.protein, a.sum.carbs, a.sum.fat].map((v, i) =>
      v == null ? null : v * (i === 2 ? 9 : 4),
    ),
    sum = distribution.reduce<number>((s, v) => s + (v ?? 0), 0);
  return (
    <>
      <h1>Nutrition</h1>
      <div className="tabs">
        {["nutrition", "nutrition/macros", "nutrition/micros"].map((s, i) => (
          <button aria-pressed={path === s} key={s} onClick={() => go(s)}>
            {["Overview", "Macros", "Micros"][i]}
          </button>
        ))}
      </div>
      {path === "nutrition" ? (
        <Overview />
      ) : (
        <section className="panel stack">
          {path.endsWith("macros") &&
            a.size > 0 &&
            sum > 0 &&
            macros.slice(1, 4).every((k) => a.count[k] === a.size) && (
              <div>
                <h2>Energy from macros</h2>
                {distribution.map((v, i) => (
                  <div key={i}>
                    {defs[macros[i + 1]][0]} · {fmt((v! * 100) / sum)}%
                    <div className="track">
                      <motion.span
                        initial={reduced ? false : { width: 0 }}
                        animate={{ width: (v! * 100) / sum + "%" }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          <small>
            Totals include reported amounts only. A dash means unavailable.
            Select a nutrient to see contributions.
          </small>
          {(path.endsWith("macros") ? macros : micros).map((k) => (
            <div key={k}>
              {["a", "calcium", "choline"].includes(k) && (
                <h2>
                  {k === "a"
                    ? "Vitamins"
                    : k === "calcium"
                      ? "Minerals"
                      : "Other"}
                </h2>
              )}
              <Metric k={k} inspect={set} full />
            </div>
          ))}
        </section>
      )}
      <Trends />
      {inspect && <Breakdown k={inspect} close={() => set(undefined)} />}
    </>
  );
}
