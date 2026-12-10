import { requestJson } from "../shared/http";

export type EventDetails = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceMinor: number;
};

export type EventRecord = EventDetails & { id: string; seatsAvailable: number };

export async function requestEvents<T>(
  token: string, path = "", options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body) headers.set("Content-Type", "application/json");
  return requestJson<T>(`/api/events${path}`, { ...options, headers });
}
