import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import type { APIRequestContext, Page } from "@playwright/test";

const password = "event catalog browser passphrase";
const futureDay = new Date(Date.now() + 6 * 86_400_000 + 19_800_000).toISOString().slice(0, 10);

async function account(request: APIRequestContext, admin = false) {
  const email = `events-${randomUUID()}@example.com`;
  const created = await request.post("/api/auth/register", { data: { email, password } });
  expect(created.status()).toBe(201);
  if (admin) {
    execFileSync("python", ["-m", "app.admin", email], {
      cwd: new URL("../../backend/", import.meta.url),
    });
  }
  return email;
}

async function login(page: Page, email: string) {
  await page.goto("/");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function eventFixture(request: APIRequestContext, admin: string, name: string, category: string) {
  const response = await request.post("/api/auth/login", { data: { email: admin, password } });
  expect(response.status()).toBe(200);
  const { accessToken } = await response.json();
  const event = await request.post("/api/events", {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: {
      eventCode: randomUUID(), name, venue: "River Hall", category,
      startsAt: `${futureDay}T19:00:00+05:30`, ticketPriceMinor: 125_050, seatsAvailable: 12,
    },
  });
  expect(event.status()).toBe(201);
}

test("attendee filters the catalog on mobile and can clear the search", async ({ page, request }) => {
  const admin = await account(request, true);
  const attendee = await account(request);
  const suffix = randomUUID().slice(0, 8);
  const expected = `Lantern ${suffix}`;
  const other = `Lantern workshop ${suffix}`;
  await eventFixture(request, admin, expected, "Concert");
  await eventFixture(request, admin, other, "Workshop");
  await page.setViewportSize({ width: 320, height: 760 });
  await login(page, attendee);

  await expect(page.getByRole("heading", { name: "Explore events" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Manage events" })).toHaveCount(0);
  await expect(page.getByRole("article", { name: expected })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  await page.getByText("Search and filters", { exact: true }).click();
  await page.getByLabel("Event name").fill(suffix.toUpperCase());
  await page.getByLabel("Venue").fill("river");
  await page.getByLabel("Category").fill("concert");
  await page.getByLabel("From date").fill(futureDay);
  await page.getByLabel("Through date").fill(futureDay);
  await page.getByLabel("Minimum price (₹)").fill("1250.50");
  await page.getByLabel("Maximum price (₹)").fill("1250.50");
  await page.getByRole("button", { name: "Search events" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article", { name: expected })).toContainText("12 tickets available");

  await page.getByLabel("Category").fill("No matching category");
  await page.getByRole("button", { name: "Search events" }).click();
  await expect(page.getByText("No events match your filters.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByRole("article", { name: other })).toBeVisible();
});

test("admin creates, edits, adds seats and deletes an event through the UI", async ({ page, request }) => {
  const admin = await account(request, true);
  const code = randomUUID();
  const name = `Evening print fair ${code.slice(0, 8)}`;
  const revised = `Updated ${name}`;
  await login(page, admin);
  await expect(page.getByRole("heading", { name: "Explore events" })).toBeVisible();
  await page.getByRole("button", { name: "Manage events" }).click();
  await expect(page.getByRole("heading", { name: "Manage events" })).toBeVisible();
  await page.getByRole("button", { name: "Create event" }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Event code").fill(code);
  await dialog.getByLabel("Event name").fill(name);
  await dialog.getByLabel("Venue").fill("Studio Hall");
  await dialog.getByLabel("Category").fill("Art");
  await dialog.getByLabel("Start date and time (IST)").fill(`${futureDay}T18:30`);
  await dialog.getByLabel("Ticket price (₹)").fill("499.50");
  await dialog.getByLabel("Initial seats").fill("12");
  await dialog.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText("Event created.", { exact: true })).toBeVisible();

  let card = page.getByRole("article", { name, exact: true });
  await card.getByRole("button", { name: "Edit" }).click();
  await expect(dialog.getByLabel("Start date and time (IST)")).toHaveValue(`${futureDay}T18:30`);
  await dialog.getByLabel("Event name").fill(revised);
  await expect(dialog.getByLabel("Initial seats")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Event updated.", { exact: true })).toBeVisible();

  card = page.getByRole("article", { name: revised, exact: true });
  await card.getByRole("button", { name: "Add seats" }).click();
  await dialog.getByLabel("Seats to add").fill("7");
  await dialog.getByRole("button", { name: "Add seats" }).click();
  await expect(card).toContainText("19 tickets available");

  await card.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toContainText("This removes the event from the catalog.");
  await dialog.getByRole("button", { name: "Keep event" }).click();
  await expect(card.getByRole("button", { name: "Delete" })).toBeFocused();
  await card.getByRole("button", { name: "Delete" }).click();
  await dialog.getByRole("button", { name: "Delete event" }).click();
  await expect(page.getByText("Event deleted.", { exact: true })).toBeVisible();
  await expect(card).toHaveCount(0);

  await page.getByRole("button", { name: "Explore events" }).click();
  await expect(page.getByRole("heading", { name: "Explore events" })).toBeVisible();
  await expect(page.getByRole("article", { name: revised, exact: true })).toHaveCount(0);
});

test("a failed catalog request can be retried", async ({ page, request }) => {
  const attendee = await account(request);
  await page.route("**/api/events", (route) => route.fulfill({ status: 503 }));
  await login(page, attendee);
  await expect(page.getByRole("heading", { name: "Explore events" })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Could not load events.");
  await page.unroute("**/api/events");
  const recovered = page.waitForResponse((response) =>
    response.url().endsWith("/api/events") && response.status() === 200,
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await recovered;
  await expect(page.getByRole("alert")).toHaveCount(0);
});
