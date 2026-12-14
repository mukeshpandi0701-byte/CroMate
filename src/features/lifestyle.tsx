import { useState } from "react";
import { Button, Field, Select } from "@/components/ui";
import { useApp } from "@/components/context";
import { Remove } from "@/components/workspace";
import dynamic from "next/dynamic";
const Chart = dynamic(() => import("@/components/chart").then((m) => m.Chart), {
  loading: () => (
    <div style={{ height: 200 }} role="status">
      Loading chart…
    </div>
  ),
});
import {
  convert,
  fmt,
  move,
  sleepHours,
  waterTotal,
} from "@/lib/nutrition/engine";
import { measures } from "@/lib/model";
import { Trends } from "./nutrition";
function Hydration() {
  const { date, db, p, save } = useApp(),
    logs = db.hydration_logs,
    items = logs.filter((r) => r.data.date === date),
    total = waterTotal(items.map((r) => r.data));
  const add = (ml: number) => save("hydration_logs", { date, ml });
  return (
    <>
      <section className="panel stack">
        <h2>
          {fmt(items.length ? total : null)} ml{" "}
          {p.water ? "/ " + fmt(p.water) + " ml" : "· No personal target"}
        </h2>
        {p.water && (
          <progress aria-label="Daily hydration" max={p.water} value={total} />
        )}
        <div className="flex flex-wrap gap-2">
          {[100, 250, 500].map((n) => (
            <Button key={n} onClick={() => add(n)}>
              + {n} ml
            </Button>
          ))}
        </div>
        <form
          className="flex gap-2 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            add(Number(new FormData(e.currentTarget).get("ml")));
          }}
        >
          <Field
            name="ml"
            type="number"
            min="1"
            max="5000"
            required
            label="Custom amount · ml"
          />
          <Button>Add</Button>
        </form>
      </section>
      <section className="panel">
        <h2>Water history</h2>
        {logs.map((r) => (
          <div className="row line" key={r.id}>
            {r.data.date} · {r.data.ml} ml
            <Remove onClick={() => save("hydration_logs", null, r.id)} />
          </div>
        ))}
      </section>
    </>
  );
}
function Sleep() {
  const { db, date, save } = useApp(),
    logs = db.sleep_logs;
  const week = Array.from({ length: 7 }, (_, i) => move(date, i - 6))
    .map((d) => logs.filter((r) => r.data.date === d))
    .filter((rows) => rows.length);
  const avg = week.length
    ? week.flat().reduce((s, { data: d }) => s + sleepHours(d.bed, d.wake), 0) /
      week.length
    : null;
  return (
    <>
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            d = Object.fromEntries(new FormData(form));
          if (
            await save("sleep_logs", {
              date,
              bed: String(d.bed),
              wake: String(d.wake),
              quality: Number(d.quality) || undefined,
              notes: String(d.notes),
            })
          )
            form.reset();
        }}
      >
        <small>
          Use the date you went to bed. Earlier wake times count as the next
          day.
        </small>
        <div className="fields">
          <Field type="time" name="bed" label="Bedtime" required />
          <Field type="time" name="wake" label="Wake-up" required />
          <Field
            type="number"
            min="1"
            max="5"
            label="Quality · 1–5 (optional)"
            name="quality"
          />
          <Field name="notes" label="Notes" />
        </div>
        <Button>Log sleep</Button>
      </form>
      <section className="panel">
        <h2>
          Average {fmt(avg)} hours · {week.length}/7 days logged
        </h2>
        {logs.map(({ data: d, id }) => (
          <div className="row line" key={id}>
            <div>
              {d.date} · {d.bed} – {d.wake} · {fmt(sleepHours(d.bed, d.wake))} h
              <small>
                Quality {fmt(d.quality)} · {d.notes}
              </small>
            </div>
            <Remove onClick={() => save("sleep_logs", null, id)} />
          </div>
        ))}
      </section>
    </>
  );
}
function Workouts() {
  const { p, db, date, save } = useApp(),
    [count, set] = useState(1),
    imp = p.units === "Imperial",
    unit = imp ? "lb" : "kg";
  return (
    <>
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            d = Object.fromEntries(new FormData(form));
          const exercises = Array.from({ length: count }, (_, i) => ({
            name: String(d["exercise" + i]),
            sets: Number(d["sets" + i]),
            reps: Number(d["reps" + i]),
            weight: convert(Number(d["weight" + i]), true, imp, true),
          }));
          if (
            await save("workout_sessions", {
              date,
              name: String(d.name),
              duration: Number(d.duration),
              notes: String(d.notes),
              exercises,
            })
          ) {
            form.reset();
            set(1);
          }
        }}
      >
        <div className="fields">
          <Field name="name" label="Workout name" required />
          <Field
            name="duration"
            type="number"
            label="Minutes"
            min="1"
            required
          />
        </div>
        {Array.from({ length: count }, (_, i) => (
          <div className="fields line" key={i}>
            <Field
              name={"exercise" + i}
              label={"Exercise " + (i + 1)}
              required
            />
            {["sets", "reps", "weight"].map((k) => (
              <Field
                key={k}
                name={k + i}
                type="number"
                label={k === "weight" ? "Load · " + unit : k}
                min={k === "weight" ? 0 : 1}
                step={k === "weight" ? "any" : 1}
                required
                defaultValue={k === "weight" ? 0 : 1}
              />
            ))}
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => set(count + 1)}>
          Add exercise
        </Button>
        {count > 1 && (
          <button type="button" onClick={() => set(count - 1)}>
            Remove last exercise
          </button>
        )}
        <Field name="notes" label="Notes" />
        <Button>Save workout</Button>
        <small>Exercise does not change your calorie target.</small>
      </form>
      <section className="panel">
        <h2>Exercise history</h2>
        {db.workout_sessions.map(({ id, data: d }) => (
          <div key={id} className="line row">
            <div>
              {d.date} · {d.name} · {d.duration} min
              {d.exercises.map((x, i) => (
                <small key={i}>
                  {x.name} · {x.sets} × {x.reps} ·{" "}
                  {fmt(convert(x.weight, true, imp))} {unit}
                </small>
              ))}
              <p>{d.notes}</p>
            </div>
            <Remove onClick={() => save("workout_sessions", null, id)} />
          </div>
        ))}
      </section>
    </>
  );
}
export function Lifestyle({ page }: { page: string }) {
  const { p, go } = useApp();
  return (
    <>
      <h1 className="capitalize">{page}</h1>
      {!p.modules.some((m) => m === page) ? (
        <Button onClick={() => go("settings")}>Enable in settings</Button>
      ) : page === "sleep" ? (
        <Sleep />
      ) : page === "workouts" ? (
        <Workouts />
      ) : (
        <Hydration />
      )}
    </>
  );
}
export function Progress() {
  const { p, db, date, save } = useApp(),
    [key, set] = useState<(typeof measures)[number]>("weight"),
    imp = p.units === "Imperial",
    unit = (k: string) =>
      k === "weight" ? (imp ? "lb" : "kg") : imp ? "in" : "cm",
    logs = db.body_measurements;
  return (
    <>
      <h1>Progress</h1>
      <Trends />
      <section className="panel stack">
        <h2>Body measurements</h2>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              d = Object.fromEntries(new FormData(form));
            if (
              await save("body_measurements", {
                date,
                notes: String(d.notes),
                ...Object.fromEntries(
                  measures
                    .filter((k) => d[k])
                    .map((k) => [
                      k,
                      convert(Number(d[k]), k === "weight", imp, true),
                    ]),
                ),
              })
            )
              form.reset();
          }}
        >
          <div className="fields">
            {measures.map((k) => (
              <Field
                key={k}
                name={k}
                type="number"
                step="any"
                min=".01"
                label={k + " · " + unit(k)}
              />
            ))}
          </div>
          <Field label="Notes" name="notes" />
          <Button>Save measurements</Button>
        </form>
        <Select
          label="History"
          items={measures}
          value={key}
          onChange={(e) => set(e.target.value as typeof key)}
        />
        <Chart
          data={logs
            .filter((r) => r.data[key] != null)
            .map((r) => ({
              date: r.data.date,
              value: convert(r.data[key]!, key === "weight", imp),
            }))
            .sort((a, b) => a.date.localeCompare(b.date))}
          unit={unit(key)}
          target={
            key === "weight" && p.target ? convert(p.target, true, imp) : null
          }
        />
        {logs.map(({ data: d, id }) => (
          <div className="row line" key={id}>
            <div>
              {d.date}
              <small>
                {measures
                  .filter((k) => d[k] != null)
                  .map(
                    (k) =>
                      k +
                      " " +
                      fmt(convert(d[k]!, k === "weight", imp)) +
                      " " +
                      unit(k),
                  )
                  .join(" · ")}{" "}
                {d.notes}
              </small>
            </div>
            <Remove onClick={() => save("body_measurements", null, id)} />
          </div>
        ))}
      </section>
    </>
  );
}
