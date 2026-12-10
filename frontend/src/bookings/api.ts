import { requestJson } from "../shared/http";

export type BookingRecord = {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  bookedAt: string;
  status: "confirmed" | "cancelled";
  cancelledAt: string | null;
  event: { name: string; venue: string; startsAt: string; archived: boolean };
};

export function bookTickets(token: string, eventId: string, tickets: number) {
  return requestJson<BookingRecord>(`/api/events/${eventId}/book`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ tickets }),
  });
}

export function cancelBooking(token: string, bookingId: string) {
  return requestJson<BookingRecord>(`/api/bookings/${bookingId}/cancel`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function ticketCount(tickets: number) {
  return `${tickets} ${tickets === 1 ? "ticket" : "tickets"}`;
}
