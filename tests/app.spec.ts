import { test, expect } from "@playwright/test";
test("signup gives an actionable email rate limit without echoing credentials", async ({
  page,
}) => {
  await page.goto("/register");
  await page.getByLabel("Email").fill("limited@example.test");
  await page.getByLabel("Password").fill("examplePassword1");
  const response = page.waitForResponse((r) => r.url().endsWith("/api/auth"));
  await page.getByRole("button", { name: "Create account" }).click();
  expect((await response).status()).toBe(429);
  await expect(page.getByRole("status")).toContainText("email sending limit");
  await expect(page.getByRole("status")).not.toContainText(
    "limited@example.test",
  );
});
test("public entry and guarded pages", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Every nutrient/ }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/home.png" });
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/login/);
  await page.getByText("Forgot password?").click();
  await expect(
    page.getByRole("heading", { name: "Recover password" }),
  ).toBeVisible();
  await page.getByLabel("Email").fill("friend@example.test");
  await page.getByRole("button", { name: "Recover password" }).click();
  await expect(page.getByRole("status")).toContainText("inbox");
});
test("mobile onboarding, navigation, logging, recipes, preferences and logout with local fixture", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  page.on("pageerror", (error) => console.log(error.message));
  const button = (name: string) =>
      page.getByRole("button", { name, exact: true }),
    field = (name: string) => page.getByLabel(name, { exact: false }).first();
  const credentials = async () => {
    await field("Email").fill("friend@example.test");
    await field("Password").fill("examplePassword1");
  };
  await page.goto("/register");
  await credentials();
  await button("Create account").click();
  await field("Display name").fill("Alex");
  await field("Age ·").fill("30");
  await field("Height").fill("170");
  await field("Current weight").fill("65");
  await button("Continue").click();
  await expect(page.getByText(/Step 2 of 3/)).toBeVisible();
  await button("Back").click();
  await expect(field("Display name")).toHaveValue("Alex");
  await button("Continue").click();
  await button("Continue").click();
  await page.locator("input[value=hydration]").check();
  await button("Continue to dashboard").click();
  await expect(page.getByText(/Good .*Alex/)).toBeVisible();
  await button("food").click();
  await field("Search food").fill("தயிர்");
  await page.route("**/api/search", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "Provider busy or unavailable. Try the library." },
    }),
  );
  await field("Source").selectOption("Open Food Facts");
  await button("Search").click();
  await expect(page.getByText(/Provider busy or unavailable/)).toBeVisible();
  await field("Source").selectOption("Library");
  await page.unroute("**/api/search");
  await expect(page.getByText("Yogurt, plain, whole milk")).toBeVisible();
  await field("Search food").fill("idly");
  await page.getByText(/Idli · Build recipe/).click();
  await expect(button("Save recipe")).toBeDisabled();
  await expect(field("Grams")).toHaveValue("");
  await page.keyboard.press("Escape");
  await button("dashboard").click();
  const audit = async (theme: string) => {
    await expect(page.locator(".toast")).toHaveCount(0);
    for (const width of [360, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(
        page.locator(width < 720 ? ".bottom" : "aside"),
      ).toBeVisible();
      await expect(page.locator(".overview")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (width === 360 || width === 1440)
        await page.screenshot({
          path: "test-results/" + theme + width + ".png",
          animations: "disabled",
        });
    }
  };
  await audit("dark");
  await page.setViewportSize({ width: 390, height: 844 });
  await button("food").click();
  await field("Search food").fill("rice");
  await page
    .getByText(
      "Rice, white, long-grain, regular, unenriched, cooked without salt",
    )
    .click();
  await button("50 g").click();
  await expect(field("Quantity")).toHaveValue("50");
  await expect(page.getByText("50 g · 65 kcal")).toBeVisible();
  await button("Add to diary").click();
  await button("diary").click();
  await page.getByText(/65 kcal · Edit/).click();
  await field("Quantity").fill("100");
  await button("Save entry").click();
  await expect(page.getByText(/130 kcal · Edit/)).toBeVisible();
  await button("Duplicate").click();
  await expect(button("Delete")).toHaveCount(2);
  page.on("dialog", (d) => d.accept());
  await button("Delete").first().click();
  await expect(button("Delete")).toHaveCount(1);
  await button("dashboard").click();
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect(page.locator(".energyRing strong")).toHaveText("130");
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  await page
    .getByRole("button", { name: /100 g · Breakfast · Repeat/ })
    .click();
  await expect(field("Quantity")).toHaveValue("100");
  await button("Lunch").click();
  await expect(page.locator("input[name=meal]")).toHaveValue("Lunch");
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await button("More").click();
  await button("hydration").click();
  await button("+ 250 ml").click();
  await expect(page.getByText(/250 ml · No personal/)).toBeVisible();
  await button("More").click();
  await button("settings").click();
  await field("Appearance").selectOption("Light");
  await page.locator("input[value=hydration]").uncheck();
  await button("Save changes").click();
  await expect(page.locator("[data-theme=Light]")).toBeVisible();
  await audit("light");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /micronutrients reported/ }).click();
  await button("Minerals").click();
  await expect(
    page.locator("button.metric").filter({ hasText: "Vitamin D" }),
  ).toHaveCount(0);
  await page.locator("button.metric").filter({ hasText: "Iron" }).click();
  await expect(page.getByText(/ICMR-NIN 2020 · RDA/)).toBeVisible();
  await page.keyboard.press("Escape");
  await button("dashboard").click();
  await button("More").click();
  await expect(button("hydration")).toHaveCount(0);
  await button("recipes").click();
  await button("New recipe").click();
  await field("Recipe name").fill("My rice");
  await button("Add ingredient").click();
  await page
    .getByText(
      "Rice, white, long-grain, regular, unenriched, cooked without salt",
    )
    .click();
  await field("Cooked yield").fill("100");
  await button("Save recipe").click();
  await expect(button("Log")).toBeVisible();
  await button("Log").click();
  await field("Unit").selectOption("serving");
  await field("Quantity").fill("1");
  await button("Add to diary").click();
  await button("food").click();
  await button("Custom food").click();
  await field("Food name").fill("Test label");
  await field("Label basis").selectOption("Per serving");
  await field("Serving weight").fill("25");
  await field("Energy · kcal").fill("60");
  await button("Save food").click();
  await expect(page.getByText("100 g · 240 kcal")).toBeVisible();
  await button("Add to diary").click();
  await button("nutrition").click();
  await button("Micros").click();
  await expect(
    page.getByText("Insufficient data · 2/3 foods").first(),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 960 });
  await button("dashboard").click();
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect(page.locator(".energyRing strong")).toHaveText("500");
  await page.screenshot({ path: "test-results/dashboard.png" });
  await button("settings").click();
  await page.locator("input[value=workouts]").check();
  await page.locator("input[value=sleep]").check();
  await button("Save changes").click();
  await page.locator("aside").getByRole("button", { name: "sleep" }).click();
  await field("Bedtime").fill("23:30");
  await field("Wake-up").fill("07:15");
  await button("Log sleep").click();
  await expect(page.getByText(/Average 7.75 hours/)).toBeVisible();
  await button("workouts").click();
  await field("Workout name").fill("Training");
  await field("Minutes").fill("20");
  await field("Exercise 1").fill("Squats");
  await button("Save workout").click();
  await expect(page.getByText(/Squats · 1/)).toBeVisible();
  await button("progress").click();
  await field("waist").fill("75");
  await button("Save measurements").click();
  await expect(page.getByText("waist 75 cm")).toBeVisible();
  const exported = await page.request.get("/api/data?export=1");
  expect(exported.headers()["content-disposition"]).toContain("cromate.json");
  expect((await exported.json()).diary_entries).toHaveLength(3);
  await button("settings").click();
  await button("Sign out").click();
  await expect(page).toHaveURL(/login/);
  expect((await page.request.get("/api/data")).status()).toBe(401);
  await credentials();
  await button("Sign in").click();
  await expect(page.getByText(/Good .*Alex/)).toBeVisible();
});
test.describe("Installable shell", () => {
  test.use({ serviceWorkers: "allow" });
  test("offline fallback without record caching", async ({ page, context }) => {
    await page.goto("/");
    const manifest = await (
      await page.request.get("/manifest.webmanifest")
    ).json();
    expect(manifest.display).toBe("standalone");
    for (const icon of manifest.icons)
      expect((await page.request.get(icon.src)).ok()).toBeTruthy();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await context.setOffline(true);
    await page.goto("/diary");
    await expect(page.getByText(/offline/)).toBeVisible();
    expect(
      await page.evaluate(async () => {
        const cache = await caches.open("cro-offline-v1");
        return (await cache.keys()).map((r) => new URL(r.url).pathname);
      }),
    ).toEqual(["/offline.html"]);
  });
});
