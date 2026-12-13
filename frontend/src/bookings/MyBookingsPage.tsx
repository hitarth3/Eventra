import { useRef, useState } from "react";
import type { FormEvent } from "react";

import type { EventPageProps } from "../events/CatalogPage";
import { displayPrice, displayStart, ticketCount } from "../events/format";
import { HttpError } from "../shared/http";
import { Modal } from "../shared/Modal";
import { useEventClock } from "../shared/useEventClock";
import { useProtectedList } from "../shared/useProtectedList";
import { cancelBooking } from "./api";
import { BookingAttempts } from "./BookingAttempts";
import { BookingTicketDialog } from "./BookingTicketDialog";
import type { BookingRecovery } from "./BookingAttempts";
import type { BookingRecord } from "./api";

export function MyBookingsPage({
  token, onAuthLost, onExplore, ...recovery
}: EventPageProps & BookingRecovery & { onExplore: () => void }) {
  const { result, reload } = useProtectedList<BookingRecord>(
    token, "/api/bookings/me", onAuthLost, "Could not load your bookings.",
  );
  const [filter, setFilter] = useState<"all" | "confirmed" | "cancelled">("all");
  const [ticket, setTicket] = useState<BookingRecord | null>(null);
  const [selected, setSelected] = useState<BookingRecord | null>(null);
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const trigger = useRef<HTMLButtonElement | null>(null);
  const refresh = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);
  const records = result.status === "ready" ? result.items : [];
  const now = useEventClock(records.map((record) => record.event.startsAt));
  const shown = filter === "all" ? records : records.filter((record) => record.status === filter);

  function close(restoreTrigger = true) {
    setSelected(null);
    setBlocked(false);
    setError("");
    const previous = trigger.current;
    requestAnimationFrame(() => {
      if (restoreTrigger && previous?.isConnected) previous.focus();
      else refresh.current?.focus();
    });
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || inFlight.current || blocked || Date.parse(selected.event.startsAt) <= now) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      await cancelBooking(token, selected.id);
      setNotice("Booking cancelled.");
      close(false);
      reload();
    } catch (issue) {
      if (issue instanceof HttpError && issue.status === 401) {
        onAuthLost();
      } else if (issue instanceof HttpError && issue.status < 500) {
        setError(issue.message || "This booking could not be cancelled.");
        if (issue.status === 404 || issue.status === 409) {
          setBlocked(true);
          reload();
        }
      } else {
        setBlocked(true);
        setError("The cancellation could not be confirmed here. Refresh My Bookings before trying again.");
      }
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <BookingAttempts {...recovery} token={token} onAuthLost={onAuthLost} onResolved={() => {
        setFilter("all");
        setNotice("Booking status resolved.");
        reload();
      }} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Booking status">
          {(["all", "confirmed", "cancelled"] as const).map((status) => (
            <button key={status} className="filter-chip capitalize" type="button" aria-pressed={filter === status}
              onClick={() => setFilter(status)}>{status}</button>
          ))}
        </div>
        <button className="secondary-action" ref={refresh} type="button" onClick={reload}>Refresh bookings</button>
      </div>
      {notice && <p className="form-message mb-4" role="status">{notice}</p>}
      {result.status === "loading" && <p className="text-muted" role="status">Loading bookings…</p>}
      {result.status === "error" && <p className="form-message form-error" role="alert">{result.message}</p>}
      {result.status === "ready" && shown.length === 0 && (
        <div className="empty-state">
          <p className="font-display text-2xl font-semibold">
            {records.length === 0 ? "No bookings yet." : `No ${filter} bookings.`}
          </p>
          {records.length === 0 && <button className="primary-action mt-4" type="button" onClick={onExplore}>
            Browse events
          </button>}
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((record) => {
          const cancelled = record.status === "cancelled";
          const canCancel = !cancelled && Date.parse(record.event.startsAt) > now;
          const headingId = `booking-${record.id}`;
          return (
            <article key={record.id} aria-labelledby={headingId}
              className="ticket grid min-w-0 gap-4 rounded-lg border border-rule bg-surface p-5 sm:p-6">
              <div>
                <h2 id={headingId} className="font-display text-2xl leading-tight font-semibold [overflow-wrap:anywhere]">{record.event.name}</h2>
                <p className="mt-2 text-sm text-muted [overflow-wrap:anywhere]">{record.event.venue}</p>
                <time className="mt-3 block text-sm font-semibold" dateTime={record.event.startsAt}>
                  {displayStart(record.event.startsAt)}
                </time>
                {record.event.archived && <p className="mt-2 text-sm text-muted">Archived event</p>}
              </div>
              <dl className="space-y-2 border-t border-dashed border-rule pt-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <dt className="font-semibold">{ticketCount(record.tickets)}</dt>
                  <dd className={`rounded-md px-2.5 py-1 font-bold ${cancelled ? "bg-unavailable text-ink" : "bg-booked text-white"}`}>
                    {cancelled ? "Cancelled" : "Confirmed"}
                  </dd>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <dt className="text-muted">Booking total</dt>
                  <dd className="font-display text-xl font-semibold">{displayPrice(record.totalPriceMinor)}</dd>
                </div>
              </dl>
              {!cancelled && (
                <div className="flex flex-wrap items-center gap-2">
                  <button className="primary-action text-sm" type="button" onClick={(event) => {
                    trigger.current = event.currentTarget;
                    setTicket(record);
                  }}>View ticket</button>
                  {canCancel && <button className="secondary-action text-rust-dark" type="button" onClick={(event) => {
                    trigger.current = event.currentTarget;
                    setNotice("");
                    setSelected(record);
                  }}>Cancel booking</button>}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {ticket && <BookingTicketDialog booking={ticket} onClose={() => {
        setTicket(null);
        requestAnimationFrame(() => trigger.current?.focus());
      }} />}
      {selected && (
        <Modal title="Cancel booking" busy={pending} onDismiss={() => close()}>
          <p className="mt-4 text-muted">
            This will release {ticketCount(selected.tickets)} for <strong className="[overflow-wrap:anywhere]">{selected.event.name}</strong>.
          </p>
          {(error || Date.parse(selected.event.startsAt) <= now) && (
            <p className="form-message form-error mt-4" role="alert">{error || "This event has started."}</p>
          )}
          <form onSubmit={confirm} aria-busy={pending} className="mt-5 flex flex-wrap justify-end gap-2">
            <button className="secondary-action" type="button" disabled={pending} onClick={() => close()}>
              Keep booking
            </button>
            <button className="primary-action" type="submit"
              disabled={pending || blocked || Date.parse(selected.event.startsAt) <= now}>
              {pending ? "Cancelling…" : "Cancel booking"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
