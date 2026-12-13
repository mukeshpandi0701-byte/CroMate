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
    return <p>No reported values in this period.</p>;
  return (
    <div className="chart">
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
            contentStyle={{
              background: "var(--raised)",
              borderColor: "var(--border)",
            }}
            cursor={{ fill: "var(--border)" }}
            formatter={(v) => [fmt(Number(v)), unit]}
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
