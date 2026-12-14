import { useForm } from "react-hook-form";
import { useState } from "react";
import { standards } from "@/lib/nutrition/india";
import {
  activity,
  goals,
  diets,
  modules,
  profile,
  type Profile,
  type Row,
  type Save,
} from "@/lib/model";
import { convert, fmt, targets } from "@/lib/nutrition/engine";
import { Button, Field, Select, Privacy } from "@/components/ui";
import { AuthForm } from "./auth";
export function ProfileForm({
  row,
  save,
  done,
  settings,
}: {
  row?: Row<"profiles">;
  save: Save;
  done: () => void;
  settings?: boolean;
}) {
  const p = row?.data,
    imperial = p?.units === "Imperial";
  const [imp, setImp] = useState(imperial),
    [error, set] = useState("");
  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { isSubmitting },
  } = useForm<Profile>({
    defaultValues: p
      ? {
          ...p,
          height: convert(p.height, false, imperial),
          weight: convert(p.weight, true, imperial),
          target: p.target ? convert(p.target, true, imperial) : undefined,
        }
      : {
          zone: "Asia/Kolkata",
          standard: "ICMR-NIN 2020",
          theme: "Dark",
          protein: 20,
          fat: 30,
          adjust: 5,
          modules: [],
        },
  });
  const numeric = {
    setValueAs: (v: string) => (v === "" || v == null ? undefined : Number(v)),
  };
  const plan = p && targets(p);
  const units = register("units");
  return (
    <div className="stack">
      <h1>
        {settings ? "Settings" : p ? "Your profile" : "Tell us about you"}
      </h1>
      {plan && (
        <div className="panel">
          <h2>Current estimates</h2>
          <p>
            BMI {fmt(plan.bmi)} · BMR {fmt(plan.bmr)} · Maintenance{" "}
            {fmt(plan.tdee)} · Target {fmt(plan.intake.energy)} kcal
          </p>
          <small>
            BMI is a size index. It cannot determine health or body fat.{" "}
            {plan.intake.energy == null &&
              "Automatic targets unavailable for these inputs."}
          </small>
        </div>
      )}
      <form
        className="stack"
        onSubmit={handleSubmit(async (data) => {
          const parsed = profile.safeParse({
            ...data,
            modules: data.modules || [],
            height: convert(data.height, false, imp, true),
            weight: convert(data.weight, true, imp, true),
            target: data.target
              ? convert(data.target, true, imp, true)
              : undefined,
          });
          if (!parsed.success) {
            const issue = parsed.error.issues[0];
            set(issue.path.join(" ") + " " + issue.message);
            return;
          }
          if (await save("profiles", parsed.data, row?.id)) done();
        })}
      >
        <section className="panel stack">
          <h2>Personal details</h2>
          <div className="fields">
            <Field label="Display name" required {...register("name")} />
            <Field
              label="Age · update each birthday"
              type="number"
              min="18"
              max="110"
              required
              {...register("age", numeric)}
            />
            <Select
              label="Sex for equations"
              items={["Female", "Male"]}
              {...register("sex")}
            />
            <Select
              label="Units"
              items={["Metric", "Imperial"]}
              {...units}
              onChange={(e) => {
                const next = e.target.value === "Imperial";
                for (const k of ["weight", "height", "target"] as const) {
                  const v = getValues(k);
                  if (v) setValue(k, convert(v, k !== "height", true, !next));
                }
                setImp(next);
                units.onChange(e);
              }}
            />
            {(["height", "weight", "target"] as const).map((k) => (
              <Field
                key={k}
                label={
                  (k === "target"
                    ? "Target weight (optional)"
                    : k === "height"
                      ? "Height"
                      : "Current weight") +
                  " · " +
                  (k === "height" ? (imp ? "in" : "cm") : imp ? "lb" : "kg")
                }
                required={k !== "target"}
                type="number"
                step="any"
                min=".01"
                {...register(k, numeric)}
              />
            ))}
            <Select
              label="Activity"
              items={Object.keys(activity)}
              {...register("activity")}
            />
            <Select label="Diet" items={diets} {...register("diet")} />
            <Select
              label="Appearance"
              items={["Dark", "Light", "System"]}
              {...register("theme")}
            />
            <Field
              label="Time zone"
              list="zones"
              required
              {...register("zone")}
            />
            <datalist id="zones">
              {Intl.supportedValuesOf("timeZone").map((z) => (
                <option key={z}>{z}</option>
              ))}
            </datalist>
          </div>
          <label className="check">
            <input type="checkbox" {...register("special")} />
            Pregnant, breastfeeding or need medical guidance · disable automatic
            targets
          </label>
        </section>
        <section className="panel stack">
          <h2>Daily targets</h2>
          <Select
            label="Nutrient reference"
            items={standards}
            {...register("standard")}
          />
          <small>
            ICMR-NIN 2020 covers eight nutrients for ages 19–39 here. Other
            nutrients and ages use Health Canada DRI. Open a nutrient to see its
            source and available limits.
          </small>
          <div className="fields">
            <Select label="Goal" items={goals} {...register("goal")} />
            <Field
              label="Gain or loss adjustment · 0–10%"
              type="number"
              required
              {...register("adjust", numeric)}
            />
            <Field
              label="Energy · custom goal only (kcal)"
              type="number"
              {...register("energy", numeric)}
            />
            <Field
              label="Protein · 10–35%"
              type="number"
              required
              {...register("protein", numeric)}
            />
            <Field
              label="Fat · 20–35%"
              type="number"
              required
              {...register("fat", numeric)}
            />
            <Field
              label="Fibre override · g (optional)"
              type="number"
              {...register("fibre", numeric)}
            />
          </div>
          <small>
            Remaining energy goes to carbohydrates (at least 45%). Estimates are
            for adults only.
          </small>
        </section>
        <section className="panel stack">
          <h2>Optional lifestyle tracking</h2>
          <div className="flex gap-5 flex-wrap">
            {modules.map((m) => (
              <label key={m} className="check capitalize">
                <input type="checkbox" value={m} {...register("modules")} />
                {m}
              </label>
            ))}
          </div>
          <Field
            label="Personal water target · ml (optional)"
            type="number"
            {...register("water", numeric)}
          />
          <small>Turning a module off hides it and keeps its history.</small>
        </section>
        {error && <p role="alert">{error}</p>}
        <Button disabled={isSubmitting}>
          {p ? "Save changes" : "Continue to dashboard"}
        </Button>
      </form>
      <section className="panel stack">
        <Privacy />
        {p && (
          <>
            <a href="/api/data?export=1" download>
              Export my records (JSON)
            </a>
            <details>
              <summary>Install CroMate</summary>
              <p>
                Use Install app in your browser menu or Share → Add to Home
                Screen on iPhone. Logging requires a connection.
              </p>
            </details>
          </>
        )}
        <AuthForm action="logout" />
        <details>
          <summary>Delete account</summary>
          <AuthForm action="delete" />
        </details>
      </section>
    </div>
  );
}
