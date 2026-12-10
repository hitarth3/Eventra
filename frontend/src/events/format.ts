const IST_OFFSET_MS = 19_800_000;
const DAY_MS = 86_400_000;
const MAX_PRICE_MINOR = 100_000_000;

const priceFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const startFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric",
  hour: "numeric", minute: "2-digit",
});

export function displayPrice(paise: number) {
  return paise === 0 ? "Free" : priceFormatter.format(paise / 100);
}

export function displayStart(timestamp: string) {
  return `${startFormatter.format(new Date(timestamp))} IST`;
}

export function istDateTimeInput(timestamp: string) {
  return new Date(new Date(timestamp).getTime() + IST_OFFSET_MS).toISOString().slice(0, 16);
}

export function istDateBoundary(day: string, followingDay = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Enter a valid date.");
  const next = new Date(new Date(`${day}T00:00:00Z`).getTime() + (followingDay ? DAY_MS : 0));
  const boundary = next.toISOString().slice(0, 10);
  if (boundary.startsWith("+")) throw new Error("Choose an earlier end date.");
  return `${boundary}T00:00:00+05:30`;
}

export function priceInPaise(rupees: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(rupees)) {
    throw new Error("Enter a price with up to two decimal places.");
  }
  const [whole, fraction = ""] = rupees.split(".");
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (paise > MAX_PRICE_MINOR) throw new Error("The maximum price is ₹10,00,000.");
  return paise;
}

export function ticketCount(tickets: number) {
  return `${tickets} ${tickets === 1 ? "ticket" : "tickets"}`;
}
