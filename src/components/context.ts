import { createContext, useContext } from "react";
import type { Store, Profile, Save, Food, Row } from "@/lib/model";
import type { targets, aggregate } from "@/lib/nutrition/engine";
export type Log = {
  food?: Food;
  entry?: Row<"diary_entries">;
  meal?: string;
  grams?: number;
};
export const Context = createContext<{
  db: Store;
  p: Profile;
  date: string;
  today: string;
  save: Save;
  foods: Food[];
  day: Store["diary_entries"];
  daily: ReturnType<typeof aggregate>;
  go: (s: string) => void;
  log: (options: Log) => void;
  plan: ReturnType<typeof targets>;
  notify: (s: string) => void;
} | null>(null);
export function useApp() {
  return useContext(Context)!;
}
