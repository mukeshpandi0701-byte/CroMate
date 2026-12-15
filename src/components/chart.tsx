import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts";
import { useReducedMotion } from "motion/react";
import { fmt } from "@/lib/nutrition/engine";
export function Chart({
  data,
  target,
  unit,
}: {
  data: { date: string; value: number | null; partial?: boolean }[];
  target?: number | null;
  unit: string;
}) {
  const reduced = useReducedMotion();
  if (!data.some((d) => d.value != null))
    return <p className="empty">No reported values in this period.</p>;
  return (
    <div
      className="chart"
      role="group"
      aria-label={
        "Daily values in " + unit + ". Use arrow keys to explore dates."
      }
    >
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={(s) => s.slice(5)}
            tick={{ fill: "var(--muted)" }}
          />
          <YAxis width={55} tick={{ fill: "var(--muted)" }} />
          <Tooltip
            isAnimationActive={!reduced}
            filterNull={false}
            cursor={{ fill: "var(--border)" }}
            content={({ active, label }) => {
              const d = active
                ? data.find((row) => row.date === label)
                : undefined;
              return d ? (
                <div className="chartTip" role="status">
                  <strong>{d.date}</strong>
                  <div>
                    {d.value == null
                      ? "No data"
                      : fmt(d.value) +
                        " " +
                        unit +
                        (d.partial ? " · Partial" : "")}
                  </div>
                </div>
              ) : null;
            }}
          />
          {target && (
            <ReferenceLine
              y={target}
              ifOverflow="extendDomain"
              stroke="var(--text)"
              strokeDasharray="4 4"
            />
          )}
          <Bar
            name={unit}
            dataKey="value"
            fill="var(--accent)"
            maxBarSize={36}
            radius={[5, 5, 0, 0]}
            isAnimationActive={!reduced}
            animationDuration={450}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
