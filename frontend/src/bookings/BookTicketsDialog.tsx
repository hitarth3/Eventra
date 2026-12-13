import { useRef, useState } from "react";
import type { FormEvent } from "react";

import type { EventRecord } from "../events/api";
import { displayPrice, displayStart, ticketCount } from "../events/format";
import { HttpError } from "../shared/http";
import { Modal } from "../shared/Modal";
import { bookTickets } from "./api";
import type { BookingRecord } from "./api";
import type { BookingAttempt } from "./attempts";

type BookTicketsProps = {
  event: EventRecord;
  token: string;
  started: boolean;
  onBooked: (booking: BookingRecord) => void;
  onClose: () => void;
  onAuthLost: () => void;
  onInventoryChange: () => void;
  onOpenBookings: () => void;
  rememberAttempt: (attempt: BookingAttempt) => void;
  forgetAttempt: (key: string) => void;
};

export function BookTicketsDialog({
  event, token, started, onBooked, onClose, onAuthLost, onInventoryChange, onOpenBookings, rememberAttempt, forgetAttempt,
}: BookTicketsProps) {
  const [quantity, setQuantity] = useState("1");
  const [available, setAvailable] = useState(event.seatsAvailable);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const inFlight = useRef(false);
  const tickets = Number(quantity);
  const validQuantity = Number.isInteger(tickets) && tickets > 0 && tickets <= available;
  const locked = pending || started || unavailable || uncertain || available < 1;

  async function submit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    if (inFlight.current || started || unavailable || uncertain || !validQuantity) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    const attempt: BookingAttempt = {
      key: crypto.randomUUID(), eventId: event.id, eventName: event.name, tickets,
      state: "uncertain", message: "We could not verify the server’s response.",
    };
    rememberAttempt(attempt);
    try {
      const booking = await bookTickets(token, event.id, tickets, attempt.key);
      forgetAttempt(attempt.key);
      onBooked(booking);
    } catch (issue) {
      if (issue instanceof HttpError && issue.status < 500) {
        rememberAttempt({ ...attempt, state: "failed", message: issue.message || "The request was declined." });
      }
      if (issue instanceof HttpError && issue.status === 401) {
        onAuthLost();
      } else if (issue instanceof HttpError && issue.code === "INSUFFICIENT_SEATS"
        && typeof issue.seatsAvailable === "number") {
        const remaining = issue.seatsAvailable;
        setAvailable(remaining);
        setError(remaining === 0
          ? "No tickets are available for this event."
          : `Only ${ticketCount(remaining)} available. Adjust the quantity to continue.`);
        onInventoryChange();
      } else if (issue instanceof HttpError && issue.status < 500) {
        setError(issue.message || "Could not book tickets.");
        if (issue.status === 404 || issue.code === "EVENT_STARTED") {
          setUnavailable(true);
          onInventoryChange();
        }
      } else {
        setUncertain(true);
        setError("Your booking could not be confirmed here. Check My Bookings before trying again.");
        onInventoryChange();
      }
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <Modal title="Book tickets" busy={pending} onDismiss={onClose}>
      <p className="mt-3 font-bold [overflow-wrap:anywhere]">{event.name}</p>
      <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">{event.venue} · {displayStart(event.startsAt)}</p>
      <p className="mt-1 text-sm text-muted">{event.ticketPriceMinor ? `${displayPrice(event.ticketPriceMinor)} per ticket` : "Free admission"}</p>
      {(error || started) && (
        <p className="form-message form-error mt-4" role="alert">{error || "This event has started."}</p>
      )}
      <form className="mt-5 space-y-5" onSubmit={submit} aria-busy={pending}>
        <div className="rounded-lg border border-rule bg-paper p-4">
          <label htmlFor="ticket-quantity" className="field-label mb-2">Ticket quantity</label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="secondary-action w-11" aria-label="Remove one ticket"
              disabled={locked || tickets <= 1} onClick={() => setQuantity(String(Math.max(1, tickets - 1)))}>−</button>
            <input id="ticket-quantity" className="field-input mt-0 max-w-20 text-center tabular-nums"
              type="number" inputMode="numeric" min={1} max={available} step={1} required
              value={quantity} onChange={(change) => setQuantity(change.target.value)} disabled={locked}
              aria-describedby="booking-availability" />
            <button type="button" className="secondary-action w-11" aria-label="Add one ticket"
              disabled={locked || tickets >= available} onClick={() => setQuantity(String(Math.min(available, tickets + 1)))}>+</button>
          </div>
          <p id="booking-availability" className="mt-2 text-sm text-muted">{ticketCount(available)} available</p>
        </div>
        <dl className="flex flex-wrap items-baseline justify-between gap-2 border-t border-dashed border-rule pt-4">
          <dt className="text-sm font-bold">Estimated total</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">
            {validQuantity ? displayPrice(tickets * event.ticketPriceMinor) : "—"}
          </dd>
        </dl>
        <div className="flex flex-wrap justify-end gap-2">
          <button className="secondary-action" type="button" disabled={pending} onClick={onClose}>Close</button>
          {uncertain && <button className="secondary-action" type="button" onClick={onOpenBookings}>View My Bookings</button>}
          <button className="primary-action" type="submit"
            disabled={pending || started || unavailable || uncertain || !validQuantity}>
            {pending ? "Booking…" : "Confirm booking"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
