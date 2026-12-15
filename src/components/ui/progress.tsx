import { useEffect, useState, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";
import { fmt } from "@/lib/nutrition/engine";
export function AnimatedValue({ value }: { value: number }) {
  const last = useRef(0);
  const [shown, set] = useState(0),
    reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const controls = animate(last.current, value, {
      duration: 0.55,
      onUpdate: (v) => {
        last.current = v;
        set(v);
      },
    });
    return () => controls.stop();
  }, [value, reduced]);
  return (
    <strong aria-label={fmt(value)}>{fmt(reduced ? value : shown)}</strong>
  );
}
