import { useEffect, useState } from "react";

export type BookingAttempt = {
  key: string;
  eventId: string;
  eventName: string;
  tickets: number;
  state: "uncertain" | "failed";
  message: string;
};

export function useBookingAttempts(userId: string) {
  const storageKey = `eventra:booking-attempts:${userId}`;
  const [attempts, setAttempts] = useState<BookingAttempt[]>(() => {
    try {
      const remembered: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      if (!Array.isArray(remembered)) return [];
      return remembered.filter((entry): entry is BookingAttempt =>
        entry && typeof entry.key === "string" && typeof entry.eventId === "string"
        && typeof entry.eventName === "string" && Number.isInteger(entry.tickets)
        && (entry.state === "uncertain" || entry.state === "failed")
        && typeof entry.message === "string",
      );
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(attempts));
    } catch {
      // History still works for this session if browser storage is unavailable.
    }
  }, [attempts, storageKey]);

  function remember(attempt: BookingAttempt) {
    setAttempts((prior) => [attempt, ...prior.filter((item) => item.key !== attempt.key)].slice(0, 20));
  }

  function forget(key: string) {
    setAttempts((prior) => prior.filter((item) => item.key !== key));
  }

  return { attempts, remember, forget };
}
