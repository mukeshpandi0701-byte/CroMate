import type { Key, Values } from "./data";
// ICMR-NIN Nutrient Requirements for Indians 2020, brief note p.6, tables 3 & 4.
// Male RDA, EAR, female RDA, EAR. Only directly comparable units.
const rows: Partial<Record<Key, [number, number, number, number]>> = {
  calcium: [1000, 800, 1000, 800],
  magnesium: [440, 370, 370, 310],
  iron: [19, 11, 29, 15],
  zinc: [17, 14, 13, 11],
  iodine: [150, 95, 150, 95],
  b9: [300, 250, 220, 180],
  b12: [2.2, 2, 2.2, 2],
  c: [80, 65, 65, 55],
};
export const standards = ["ICMR-NIN 2020", "Health Canada DRI"] as const;
export function india(age: number, male: boolean) {
  const intake: Values = {},
    ear: Values = {};
  // Limited rollout range, not a claim about the publication's age cutoffs.
  if (age >= 19 && age <= 39)
    for (const k of Object.keys(rows) as Key[]) {
      const r = rows[k]!;
      intake[k] = r[male ? 0 : 2];
      ear[k] = r[male ? 1 : 3];
    }
  return { intake, ear };
}
