import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import type { APIRequestContext, Page } from "@playwright/test";

const password = "booking browser passphrase";

async function account(request: APIRequestContext, admin = false) {
  const email = `bookings-${randomUUID()}@example.com`;
  const credentials = { email, password };
  const result = await request.post("/api/auth/register", { data: credentials });
  expect(result.status()).toBe(201);
  if (admin) {
    execFileSync("python", ["-m", "app.admin", email], {
      cwd: new URL("../../backend/", import.meta.url),
    });
  }
  const session = await request.post("/api/auth/login", { data: credentials });
  expect(session.status()).toBe(200);
  const { accessToken } = await session.json();
  return { email, headers: { Authorization: `Bearer ${accessToken}` } };
}

async function fixture(request: APIRequestContext, seatsAvailable: number) {
  const admin = await account(request, true);
  const suffix = randomUUID();
  const name = `Evening Market ${suffix.slice(0, 8)}`;
  const result = await request.post("/api/events", {
    headers: admin.headers,
    data: {
      eventCode: suffix, name, venue: "River Hall", category: "Art",
      startsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      ticketPriceMinor: 12_550, seatsAvailable,
    },
  });
  expect(result.status()).toBe(201);
  return { id: (await result.json()).id as string, name };
}

async function login(page: Page, email: string) {
  await page.goto("/");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("books a quantity, shows the recorded total, and restores tickets on cancellation", async ({ page, request }) => {
  const attendee = await account(request);
  const event = await fixture(request, 3);
  await page.setViewportSize({ width: 320, height: 760 });
  await login(page, attendee.email);
  const listing = page.getByRole("article", { name: event.name });
  await listing.getByRole("button", { name: "Book", exact: true }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Ticket quantity").fill("2");
  await expect(dialog).toContainText("₹251");
  await dialog.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText("Booking confirmed.", { exact: true })).toBeVisible();
  await expect(listing).toContainText("1 ticket available");

  await page.getByRole("button", { name: "My Bookings", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My Bookings" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const booking = page.getByRole("article", { name: event.name });
  await expect(booking).toContainText("2 tickets");
  await expect(booking).toContainText("₹251");
  await expect(booking).toContainText("Confirmed");
  await booking.getByRole("button", { name: "Cancel booking" }).click();
  await dialog.getByRole("button", { name: "Keep booking" }).click();
  await expect(booking.getByRole("button", { name: "Cancel booking" })).toBeFocused();
  await booking.getByRole("button", { name: "Cancel booking" }).click();
  await dialog.getByRole("button", { name: "Cancel booking" }).click();
  await expect(booking).toContainText("Cancelled");
  await expect(booking.getByRole("button", { name: "Cancel booking" })).toHaveCount(0);

  await page.getByRole("button", { name: "Explore events" }).click();
  await expect(listing).toContainText("3 tickets available");
});

test("keeps the quantity visible and disables booking when another buyer sells out the event", async ({ page, request }) => {
  const attendee = await account(request);
  const competitor = await account(request);
  const event = await fixture(request, 2);
  await login(page, attendee.email);
  const listing = page.getByRole("article", { name: event.name });
  await listing.getByRole("button", { name: "Book", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const quantity = dialog.getByLabel("Ticket quantity");
  await quantity.fill("2");

  const taken = await request.post(`/api/events/${event.id}/book`, {
    headers: competitor.headers, data: { tickets: 2 },
  });
  expect(taken.status()).toBe(201);
  await dialog.getByRole("button", { name: "Confirm booking" }).click();
  await expect(dialog.getByRole("alert")).toContainText("No tickets are available");
  await expect(quantity).toHaveValue("2");
  await expect(dialog.getByRole("button", { name: "Confirm booking" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(listing).toContainText("Sold out");
  await expect(listing.getByRole("button", { name: "Unavailable", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "My Bookings", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Booking attempts" })).toBeVisible();
  await expect(page.getByText("Booking not completed", { exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: event.name })).toHaveCount(0);
});

test("retries a lost booking response without creating another reservation", async ({ page, request }) => {
  const attendee = await account(request);
  const event = await fixture(request, 3);
  await page.route(`**/api/events/${event.id}/book`, async (route) => {
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    await route.abort();
  }, { times: 1 });
  await login(page, attendee.email);
  await page.getByRole("article", { name: event.name }).getByRole("button", { name: "Book", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Confirm booking" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Check My Bookings before trying again.");
  await expect(dialog.getByRole("button", { name: "Confirm booking" })).toBeDisabled();
  await dialog.getByRole("button", { name: "View My Bookings" }).click();
  await expect(page.getByRole("article", { name: event.name })).toHaveCount(1);
  await expect(page.getByRole("article", { name: event.name })).toContainText("Confirmed");
  await expect(page.getByText("Confirmation uncertain", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Retry booking safely" }).click();
  await expect(page.getByText("Booking status resolved.", { exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: event.name })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Booking attempts" })).toHaveCount(0);
});

test("confirmed bookings have a printable ticket and calendar file", async ({ page, request }) => {
  const attendee = await account(request);
  const event = await fixture(request, 4);
  const booking = await request.post(`/api/events/${event.id}/book`, {
    headers: attendee.headers, data: { tickets: 2 },
  });
  expect(booking.status()).toBe(201);
  const saved = await booking.json();

  await page.setViewportSize({ width: 320, height: 760 });
  await login(page, attendee.email);
  await page.getByRole("button", { name: "My Bookings", exact: true }).click();
  const card = page.getByRole("article", { name: event.name });
  const viewTicket = card.getByRole("button", { name: "View ticket" });
  await expect(viewTicket).toBeVisible();
  await viewTicket.click();
  const dialog = page.getByRole("dialog", { name: "Your ticket" });
  await expect(dialog).toContainText(event.name);
  await expect(dialog).toContainText("River Hall");
  await expect(dialog).toContainText("2 tickets");
  await expect(dialog).toContainText("₹251");
  await expect(dialog).toContainText(saved.id);
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);

  const downloaded = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Add to calendar" }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe("eventra-event.ics");
  const { readFile } = await import("node:fs/promises");
  const contents = await readFile(await download.path(), "utf8");
  expect(contents).toContain("BEGIN:VCALENDAR");
  expect(contents).toContain(`SUMMARY:${event.name}`);
  expect(contents).toContain("LOCATION:River Hall");

  await page.evaluate(() => {
    window.print = () => { document.documentElement.dataset.printRequested = "true"; };
  });
  await dialog.getByRole("button", { name: "Print or save PDF" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-print-requested", "true");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("heading", { name: event.name })).toBeVisible();
  await expect(page.getByRole("navigation")).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await dialog.getByRole("button", { name: "Close ticket" }).click();
  await expect(viewTicket).toBeFocused();
  await card.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel booking" }).click();
  await expect(card).toContainText("Cancelled");
  await expect(viewTicket).toHaveCount(0);
});
