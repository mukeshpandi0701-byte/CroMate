import { useEffect, useState } from "react";
import { animate, useReducedMotion } from "motion/react";
import { fmt } from "@/lib/nutrition/engine";
export function AnimatedValue({ value }: { value: number }) {
  const [shown, set] = useState(0),
    reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const controls = animate(0, value, { duration: 0.55, onUpdate: set });
    return () => controls.stop();
  }, [value, reduced]);
  return (
    <strong aria-label={fmt(value)}>{fmt(reduced ? value : shown)}</strong>
  );
}
