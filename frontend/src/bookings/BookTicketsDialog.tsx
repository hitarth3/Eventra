import { useRef, useState } from "react";
import type { FormEvent } from "react";

import type { EventRecord } from "../events/api";
import { displayPrice, displayStart, ticketCount } from "../events/format";
import { HttpError } from "../shared/http";
import { Modal } from "../shared/Modal";
import { bookTickets } from "./api";
import type { BookingRecord } from "./api";

type BookTicketsProps = {
  event: EventRecord;
  token: string;
  started: boolean;
  onBooked: (booking: BookingRecord) => void;
  onClose: () => void;
  onAuthLost: () => void;
  onInventoryChange: () => void;
  onOpenBookings: () => void;
};

export function BookTicketsDialog({
  event, token, started, onBooked, onClose, onAuthLost, onInventoryChange, onOpenBookings,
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

  async function submit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    if (inFlight.current || started || unavailable || uncertain || !validQuantity) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      onBooked(await bookTickets(token, event.id, tickets));
    } catch (issue) {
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
      <p className="mt-1 text-sm text-muted">{displayStart(event.startsAt)}</p>
      {(error || started) && (
        <p className="form-message form-error mt-4" role="alert">{error || "This event has started."}</p>
      )}
      <form className="mt-5 space-y-5" onSubmit={submit} aria-busy={pending}>
        <label className="field-label">Ticket quantity
          <input
            className="field-input" type="number" min={1} max={available} step={1} required
            value={quantity} onChange={(change) => setQuantity(change.target.value)}
            disabled={pending || started || unavailable || uncertain}
            aria-describedby="booking-availability"
          />
        </label>
        <p id="booking-availability" className="text-sm text-muted">{ticketCount(available)} available</p>
        <dl className="flex flex-wrap items-baseline justify-between gap-2 border-t border-dashed border-rule pt-4">
          <dt className="text-sm font-bold">Estimated total</dt>
          <dd className="font-display text-2xl font-semibold">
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
