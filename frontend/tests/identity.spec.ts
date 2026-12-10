import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const password = "browser test passphrase";

test("registers, signs in through the API, and clears the session on sign-out", async ({ page }) => {
  const email = `guest-${randomUUID()}@example.com`;
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);

  const registration = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/register") && response.status() === 201,
  );
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await registration;

  await expect(page.getByRole("status")).toContainText("Your account is ready.");
  await expect(page.getByLabel("Email address")).toHaveValue(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  const profile = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/me") && response.status() === 200,
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await profile;
  await expect(page.getByRole("heading", { name: "You’re signed in" })).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "You’re signed in" })).toBeFocused();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("shows duplicate and invalid credentials on a narrow viewport, then clears memory on reload", async ({ page, request }) => {
  const email = `guest-${randomUUID()}@example.com`;
  const created = await request.post("/api/auth/register", { data: { email, password } });
  expect(created.status()).toBe(201);

  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("An account already exists for this email.");

  await page.getByRole("button", { name: "Go to sign in" }).click();
  await page.getByLabel("Password", { exact: true }).fill("incorrect password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Email or password is incorrect.");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "You’re signed in" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
