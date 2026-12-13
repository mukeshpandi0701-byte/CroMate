import { createContext, useContext } from "react";
import type { Store, Profile, Save, Food, Row } from "@/lib/model";
import type { targets } from "@/lib/nutrition/engine";
export type Log = { food?: Food; entry?: Row<"diary_entries">; meal?: string };
export const Context = createContext<{
  db: Store;
  p: Profile;
  date: string;
  today: string;
  save: Save;
  foods: Food[];
  day: Store["diary_entries"];
  go: (s: string) => void;
  log: (options: Log) => void;
  plan: ReturnType<typeof targets>;
  notify: (s: string) => void;
} | null>(null);
export function useApp() {
  return useContext(Context)!;
}
