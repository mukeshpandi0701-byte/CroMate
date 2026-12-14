import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 60000,
  expect: { timeout: 10000 },
  use: {
    actionTimeout: 8000,
    channel: process.env.PW_CHANNEL || "chrome",
    baseURL: "http://127.0.0.1:3517",
    serviceWorkers: "block",
    screenshot: "only-on-failure",
  },
  webServer: [
    { command: "node tests/fixture.mjs", port: 3518 },
    {
      command:
        "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3517",
      url: "http://127.0.0.1:3517",
      env: {
        CROMATE_FIXTURE: "1",
        USDA_API_KEY: "",
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3518",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test-only",
      },
    },
  ],
});
