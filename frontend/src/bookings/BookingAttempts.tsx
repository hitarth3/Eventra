import { useRef, useState } from "react";

import { ticketCount } from "../events/format";
import { HttpError } from "../shared/http";
import { bookTickets } from "./api";
import type { BookingAttempt } from "./attempts";

export type BookingRecovery = {
  attempts: BookingAttempt[];
  rememberAttempt: (attempt: BookingAttempt) => void;
  forgetAttempt: (key: string) => void;
};

type Props = BookingRecovery & {
  token: string;
  onAuthLost: () => void;
  onResolved: () => void;
};

export function BookingAttempts({ attempts, rememberAttempt, forgetAttempt, token, onAuthLost, onResolved }: Props) {
  const [retrying, setRetrying] = useState("");
  const inFlight = useRef(false);

  async function retry(attempt: BookingAttempt) {
    if (inFlight.current) return;
    inFlight.current = true;
    setRetrying(attempt.key);
    try {
      await bookTickets(token, attempt.eventId, attempt.tickets, attempt.key);
      forgetAttempt(attempt.key);
      onResolved();
    } catch (issue) {
      if (issue instanceof HttpError && issue.status === 401) {
        onAuthLost();
      } else if (issue instanceof HttpError && issue.status < 500) {
        rememberAttempt({ ...attempt, state: "failed", message: issue.message || "The request was declined." });
      } else {
        rememberAttempt({ ...attempt, message: "We still couldn’t verify the booking. You can retry safely." });
      }
    } finally {
      inFlight.current = false;
      setRetrying("");
    }
  }

  if (!attempts.length) return null;
  return (
    <section className="attempt-panel" aria-labelledby="attempt-heading">
      <h2 id="attempt-heading" className="font-display text-2xl font-semibold">Booking attempts</h2>
      <p className="mt-1 text-sm text-muted">Saved on this device. Confirmed tickets appear in your booking history.</p>
      <ul className="mt-3 divide-y divide-rule">
        {attempts.map((attempt) => (
          <li key={attempt.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-bold [overflow-wrap:anywhere]">{attempt.eventName} · {ticketCount(attempt.tickets)}</p>
              <p className="mt-1 text-sm font-semibold text-rust-dark">
                {attempt.state === "failed" ? "Booking not completed" : "Confirmation uncertain"}
              </p>
              <p className="mt-1 text-sm text-muted" aria-live="polite">{attempt.message}</p>
            </div>
            {attempt.state === "uncertain" ? (
              <button className="secondary-action" type="button" disabled={Boolean(retrying)} onClick={() => retry(attempt)}>
                {retrying === attempt.key ? "Checking…" : "Retry booking safely"}
              </button>
            ) : (
              <button className="secondary-action" type="button" onClick={() => forgetAttempt(attempt.key)}>Dismiss</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
