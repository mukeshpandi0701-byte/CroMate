import { test, expect } from "@playwright/test";
import starter from "../src/data/usda.json";
import { checkpointData } from "../scripts/checkpoint-data";
import { tables } from "../src/lib/model";
import { dateIn, move } from "../src/lib/nutrition/engine";

test("responsive route matrix with local diary", async ({ page, baseURL }) => {
  test.setTimeout(210000);
  expect(baseURL).toBe("http://127.0.0.1:3517");
  const login = await page.request.post("/api/auth", {
    headers: { Origin: baseURL! },
    data: {
      action: "login",
      email: "friend@example.test",
      password: "examplePassword1",
    },
  });
  expect(login.ok()).toBeTruthy();
  const sample = checkpointData(starter[0]),
    today = dateIn(sample.profiles.zone);
  const row = (data: unknown) => ({
    id: crypto.randomUUID(),
    updated_at: today,
    created_at: today,
    data,
  });
  const days = [0, 1, 2, 4, 5, 6];
  const menu: [number, number, string][] = [
    [11, 105, "Breakfast"],
    [4, 180, "Breakfast"],
    [0, 245, "Lunch"],
    [3, 160, "Lunch"],
    [2, 90, "Dinner"],
    [23, 30, "Snacks"],
  ];
  const db = {
    ...Object.fromEntries(tables.map((t) => [t, []])),
    profiles: [row({ ...sample.profiles, name: "Alex", theme: "System" })],
    foods: starter.map(row),
    diary_entries: days.flatMap((d, i) =>
      menu
        .slice(0, [6, 5, 4, 6, 3, 5][i])
        .map(([index, grams, meal]) =>
          row({ food: starter[index], grams, meal, date: move(today, -d) }),
        ),
    ),
  };
  await page.route("**/api/data", (route) =>
    route.fulfill({
      json:
        new URL(page.url()).pathname === "/onboarding"
          ? { ...db, profiles: [] }
          : db,
    }),
  );
  const issues: string[] = [];
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const path of [
      "dashboard",
      "",
      "register",
      "login",
      "forgot-password",
      "reset",
      "onboarding",
      "nutrition",
      "nutrition/macros",
      "nutrition/micros",
      "food",
      "diary",
      "recipes",
      "progress",
      "workouts",
      "sleep",
      "hydration",
      "profile",
      "settings",
    ]) {
      await page.goto("/" + path);
      await expect(page.locator("h1").first()).toBeVisible();
      if (path === "onboarding")
        await expect(page.getByText(/Step 1 of 3/)).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator("body")).toHaveCSS("color-scheme", colorScheme);
      await expect(page).toHaveURL(new URL("/" + path, baseURL).href);
      if (path === "dashboard") {
        await expect(page.locator(".chart")).toBeVisible();
        console.log(
          colorScheme,
          await page.evaluate(() =>
            performance
              .getEntriesByType("resource")
              .reduce(
                (n, r) =>
                  n +
                  (/\.(js|css)$/.test(r.name)
                    ? (r as PerformanceResourceTiming).decodedBodySize
                    : 0),
                0,
              ),
          ),
        );
      }
      for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: width < 720 ? 844 : 960 });
        const extra = await page.evaluate(
          () =>
            new Promise<number>((resolve) =>
              requestAnimationFrame(() =>
                resolve(document.documentElement.scrollWidth - innerWidth),
              ),
            ),
        );
        if (extra > 0) issues.push([path, colorScheme, width, extra].join("/"));
        if (width === 390 || width === 1440) {
          if (path === "dashboard")
            await page.locator(".recharts-surface").first().waitFor();
          await page.screenshot({
            path:
              "test-results/audit/" +
              (path.replace("/", "-") || "home") +
              "-" +
              colorScheme +
              width +
              ".png",
            animations: "disabled",
          });
        }
      }
    }
  }
  expect(issues).toEqual([]);
  await page.goto("/dashboard");
  const sidebar = page.getByRole("button", { name: "Toggle sidebar" });
  await sidebar.click();
  await expect(sidebar).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 360, height: 640 });
  const quick = page
    .locator(".bottom")
    .getByRole("button", { name: "Add food" });
  await quick.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Recent", exact: true }).click();
  await dialog.getByText("Bananas, raw", { exact: true }).first().click();
  await page.setViewportSize({ width: 360, height: 390 });
  await expect(dialog.getByLabel("Quantity")).toBeFocused();
  await dialog.getByRole("button", { name: "150 g", exact: true }).click();
  await expect(dialog.getByLabel("Quantity")).toHaveValue("150");
  await expect(
    dialog.getByRole("button", { name: "Add to diary" }),
  ).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(quick).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.getByLabel("Period").selectOption("30 days");
  await page.getByText("Daily values & coverage").click();
  await expect(page.locator("details[open] .line")).toHaveCount(30);
  await page.getByLabel("Period").selectOption("1 day");
  await expect(page.locator("details[open] .line")).toHaveCount(1);
});
