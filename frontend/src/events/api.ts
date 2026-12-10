export type EventDetails = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceMinor: number;
};

export type EventRecord = EventDetails & { id: string; seatsAvailable: number };

export class EventApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function requestEvents<T>(
  token: string, path = "", options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`/api/events${path}`, { ...options, headers });
  if (!response.ok) {
    const problem = response.headers.get("Content-Type")?.includes("application/problem+json")
      ? await response.json() as { detail?: string }
      : undefined;
    throw new EventApiError(response.status, problem?.detail ?? "");
  }
  return response.status === 204 ? undefined as T : response.json();
}
