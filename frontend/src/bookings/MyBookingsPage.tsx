import { useRef, useState } from "react";
import type { FormEvent } from "react";

import type { EventPageProps } from "../events/CatalogPage";
import { displayPrice, displayStart } from "../events/format";
import { HttpError } from "../shared/http";
import { Modal } from "../shared/Modal";
import { useEventClock } from "../shared/useEventClock";
import { useProtectedList } from "../shared/useProtectedList";
import { cancelBooking, ticketCount } from "./api";
import type { BookingRecord } from "./api";

export function MyBookingsPage({ token, onAuthLost }: EventPageProps) {
  const { result, reload } = useProtectedList<BookingRecord>(
    token, "/api/bookings/me", onAuthLost, "Could not load your bookings.",
  );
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
      <button className="secondary-action mb-5" ref={refresh} type="button" onClick={reload}>
        Refresh bookings
      </button>
      {notice && <p className="form-message mb-4" role="status">{notice}</p>}
      {result.status === "loading" && <p className="text-muted" role="status">Loading bookings…</p>}
      {result.status === "error" && <p className="form-message form-error" role="alert">{result.message}</p>}
      {result.status === "ready" && records.length === 0 && <p className="text-muted">No bookings yet.</p>}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {records.map((record) => {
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
              {canCancel && (
                <div>
                  <button className="secondary-action text-rust-dark" type="button" onClick={(event) => {
                    trigger.current = event.currentTarget;
                    setNotice("");
                    setSelected(record);
                  }}>Cancel booking</button>
                </div>
              )}
            </article>
          );
        })}
      </div>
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
