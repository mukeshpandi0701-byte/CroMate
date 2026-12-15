"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ArrowLeft,
  CircleCheck,
  CalendarDays,
  ChartSpline,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Dumbbell,
  House,
  Menu,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Settings,
  UserRound,
  Utensils,
  X,
} from "lucide-react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";
import { Brand, Button, notice, Sheet } from "./ui";
import { Context, type Log } from "./context";
import {
  dateIn,
  move,
  recipeFood,
  targets,
  aggregate,
} from "@/lib/nutrition/engine";
import { modules, type Store, type Save } from "@/lib/model";
import { ProfileForm } from "@/features/profile";
import { FoodPage, Logger, Recipes } from "@/features/food";
import { Dashboard, Nutrition, Diary } from "@/features/nutrition";
import { Lifestyle, Progress } from "@/features/lifestyle";
const links = {
  dashboard: House,
  nutrition: Utensils,
  diary: BookOpen,
  food: Search,
  recipes: ChefHat,
  progress: ChartSpline,
  workouts: Dumbbell,
  sleep: Moon,
  hydration: Droplet,
  profile: UserRound,
  settings: Settings,
};
export function Workspace() {
  const reduced = useReducedMotion();
  const [db, set] = useState<Store>(),
    [error, fail] = useState(""),
    [selected, pick] = useState(""),
    [collapsed, toggle] = useState(false),
    [menu, open] = useState(false),
    [modal, log] = useState<Log>(),
    [toast, say] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined),
    owner = useRef(""),
    lock = useRef(false);
  const path = usePathname().slice(1),
    p = db?.profiles[0]?.data;
  const today = dateIn(p?.zone ?? "Asia/Kolkata"),
    date = selected || today;
  const day = useMemo(
    () => db?.diary_entries.filter((r) => r.data.date === date) ?? [],
    [db?.diary_entries, date],
  );
  const daily = useMemo(() => aggregate(day.map((r) => r.data)), [day]);
  const foods = useMemo(
    () => [
      ...(db?.recipes ?? []).map((r) =>
        recipeFood(r.data, r.id, r.updated_at.slice(0, 10)),
      ),
      ...(db?.foods ?? []).map((r) => r.data),
    ],
    [db?.recipes, db?.foods],
  );
  function notify(s: string) {
    say(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 3800);
  }
  function go(page: string) {
    window.history.pushState(null, "", "/" + page);
    open(false);
    log(undefined);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    let active = true;
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    const channel =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("cromate-session")
        : null;
    if (channel) channel.onmessage = () => location.reload();
    window.addEventListener("pageshow", restored);
    fetch("/api/data", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) {
          location.replace("/login");
          return;
        }
        const data = await r.json();
        if (active) {
          if (!r.ok) fail(data.error);
          else {
            owner.current = r.headers.get("X-CroMate-Account") ?? "";
            set(data);
          }
        }
      })
      .catch(() => fail("Connection unavailable. Reload to retry."));
    return () => {
      active = false;
      window.removeEventListener("pageshow", restored);
      channel?.close();
    };
  }, []);
  useEffect(() => {
    if (db && !p && path !== "onboarding")
      history.replaceState(null, "", "/onboarding");
  }, [db, p, path]);
  const save: Save = async (table, data, id, created) => {
    if (lock.current) {
      notify("A save is in progress. Try again in a moment.");
      return false;
    }
    lock.current = true;
    try {
      const res = await fetch("/api/data", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CroMate-Account": owner.current,
        },
        body: JSON.stringify({
          table,
          id,
          remove: data === null,
          items: data === null ? [] : Array.isArray(data) ? data : [data],
        }),
      });
      if (res.status === 401) {
        location.replace("/login");
        return false;
      }
      const rows = await res.json();
      if (!res.ok) {
        notify(rows.error);
        return false;
      }
      set(
        (prev) =>
          prev && {
            ...prev,
            [table]: [
              ...(data ? rows : []),
              ...prev[table].filter((row) => row.id !== id),
            ],
          },
      );
      if (data) created?.(rows[0].id);
      notify(
        data
          ? table === "diary_entries"
            ? "Diary updated"
            : "Saved"
          : "Removed",
      );
      return true;
    } catch {
      notify("Connection failed. Check before retrying.");
      return false;
    } finally {
      lock.current = false;
    }
  };
  if (!db)
    return (
      <main className="auth">
        <div className="stack">
          <Brand />
          <div role="status" className={error ? "" : "loading"}>
            {error || "Opening your diary…"}
          </div>
          {error && <Button onClick={() => location.reload()}>Retry</Button>}
        </div>
      </main>
    );
  const message = toast && (
    <motion.div
      role="status"
      key={toast}
      className="toast row"
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {["Diary updated", "Saved", "Removed"].includes(toast) && (
        <CircleCheck aria-hidden />
      )}
      {toast}
    </motion.div>
  );
  if (!p || path === "onboarding")
    return (
      <main className="onboard stack" data-theme={p?.theme}>
        <Brand />
        <ProfileForm
          save={save}
          row={db.profiles[0]}
          done={() => go("dashboard")}
        />
        {message}
      </main>
    );
  const visible = Object.entries(links).filter(
    ([s]) => !modules.some((m) => m === s && !p.modules.includes(m)),
  );
  function nav(mobile = false) {
    return visible
      .filter(
        ([s]) =>
          !mobile || ["dashboard", "diary", "nutrition", "food"].includes(s),
      )
      .map(([s, Icon]) => (
        <button
          title={s}
          key={s}
          aria-label={s}
          aria-current={path.split("/")[0] === s ? "page" : undefined}
          onClick={() => go(s)}
        >
          {path.split("/")[0] === s && (
            <motion.i
              aria-hidden
              className="activeMark"
              layoutId={mobile ? "tab" : menu ? undefined : "sidebar"}
              transition={{ duration: reduced ? 0 : 0.2 }}
            />
          )}
          <Icon />
          <span>{s}</span>
        </button>
      ));
  }
  const mobileLinks = nav(true);
  const edit = ["profile", "settings"].includes(path);
  return (
    <Context.Provider
      value={{
        db,
        p,
        date,
        today,
        save,
        foods,
        day,
        daily,
        go,
        log,
        plan: targets(p),
        notify,
      }}
    >
      <MotionConfig reducedMotion="user">
        <div
          className={"app " + (collapsed ? "compact" : "")}
          data-theme={p.theme}
        >
          <aside aria-label="Workspace">
            <Brand />
            <button
              className="icon"
              aria-label="Toggle sidebar"
              aria-expanded={!collapsed}
              onClick={() => toggle(!collapsed)}
            >
              <PanelLeft />
            </button>
            <nav aria-label="Primary">{nav()}</nav>
          </aside>
          <main className="content stack">
            <header className="row">
              <div className="mobile">
                {path === "dashboard" ? (
                  <Brand />
                ) : (
                  <button
                    className="icon"
                    aria-label="Back to dashboard"
                    onClick={() => go("dashboard")}
                  >
                    <ArrowLeft />
                  </button>
                )}
              </div>
              <div className="date">
                <CalendarDays aria-hidden />
                <button
                  className="icon"
                  aria-label="Previous day"
                  onClick={() => pick(move(date, -1))}
                >
                  <ChevronLeft />
                </button>
                <label>
                  {today === date ? "Today, " : ""}
                  {new Date(date + "T00:00Z").toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year:
                      date.slice(0, 4) !== today.slice(0, 4)
                        ? "numeric"
                        : undefined,
                    timeZone: "UTC",
                  })}
                  <input
                    aria-label="Diary date"
                    type="date"
                    value={date}
                    onChange={(e) => pick(e.target.value)}
                  />
                </label>
                <button
                  className="icon"
                  aria-label="Next day"
                  onClick={() => pick(move(date, 1))}
                >
                  <ChevronRight />
                </button>
              </div>
              <div className="desktop flex items-center gap-3">
                <button
                  onClick={() => go("profile")}
                  className="avatar"
                  aria-label="Profile"
                >
                  {p.name[0]}
                </button>
                <Button onClick={() => log({})}>
                  <Plus /> Add food
                </Button>
              </div>
            </header>
            <motion.div
              className="stack"
              key={path}
              initial={{ opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.22 }}
            >
              {edit ? (
                <ProfileForm
                  save={save}
                  row={db.profiles[0]}
                  done={() => go("dashboard")}
                  settings={path === "settings"}
                />
              ) : path === "dashboard" ? (
                <Dashboard />
              ) : path.startsWith("nutrition") ? (
                <Nutrition path={path} />
              ) : path === "food" ? (
                <FoodPage />
              ) : path === "recipes" ? (
                <Recipes />
              ) : path === "diary" ? (
                <Diary />
              ) : path === "progress" ? (
                <Progress />
              ) : (
                <Lifestyle page={path} />
              )}
            </motion.div>
            <footer>{notice}</footer>
          </main>
          <nav className="bottom" aria-label="Primary">
            {mobileLinks.slice(0, 2)}
            <button
              className="quickLog"
              aria-label="Add food"
              onClick={() => log({})}
            >
              <Plus />
            </button>
            {mobileLinks.slice(2)}
            <button
              aria-expanded={menu}
              aria-haspopup="dialog"
              onClick={() => open(true)}
            >
              <Menu />
              More
            </button>
          </nav>
          {menu && (
            <Sheet title="Explore" close={() => open(false)}>
              <nav className="more">{nav().slice(4)}</nav>
            </Sheet>
          )}
          {modal && <Logger options={modal} close={() => log(undefined)} />}
          {message}
        </div>
      </MotionConfig>
    </Context.Provider>
  );
}
export function Remove({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="icon"
      aria-label="Delete"
      onClick={() => {
        if (confirm("Delete this record?")) onClick();
      }}
    >
      <X />
    </button>
  );
}
