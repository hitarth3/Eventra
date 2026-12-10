import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  reporter: "list",
  expect: { timeout: 5_000 },
  use: {
    baseURL: "http://127.0.0.1:5173",
    channel: process.env.EVENTRA_BROWSER || undefined,
  },
  webServer: [
    {
      command: "python -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000",
      cwd: "../backend",
      url: "http://127.0.0.1:8000/openapi.json",
    },
    {
      command: "npm run dev",
      url: "http://127.0.0.1:5173",
    },
  ],
});
