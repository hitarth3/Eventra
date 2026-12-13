import { createPortal } from "react-dom";

import { displayPrice, displayStart, ticketCount } from "../events/format";
import { Modal } from "../shared/Modal";
import type { BookingRecord } from "./api";
import { downloadCalendarEvent } from "./calendar";

type Props = { booking: BookingRecord; onClose: () => void };

export function BookingTicketDialog({ booking, onClose }: Props) {
  if (booking.status !== "confirmed") return null;

  return createPortal(
    <Modal title="Your ticket" busy={false} onDismiss={onClose}>
      <section className="booking-ticket mt-4 overflow-hidden rounded-lg border border-rule bg-paper" aria-label="Booking ticket details">
        <div className="bg-rust-dark px-4 py-5 text-surface sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-xl font-semibold">Eventra</p>
            <p className="rounded-md bg-surface px-2 py-1 text-xs font-bold text-rust-dark">Confirmed</p>
          </div>
          <h3 className="mt-3 font-display text-3xl leading-tight font-semibold [overflow-wrap:anywhere]">
            {booking.event.name}
          </h3>
        </div>
        <dl className="grid gap-x-5 gap-y-4 px-4 py-5 text-sm sm:grid-cols-2 sm:px-6">
          <div className="min-w-0">
            <dt className="font-bold text-muted">Venue</dt>
            <dd className="mt-1 font-semibold [overflow-wrap:anywhere]">{booking.event.venue}</dd>
          </div>
          <div className="min-w-0">
            <dt className="font-bold text-muted">Date and time</dt>
            <dd className="mt-1 font-semibold">
              <time dateTime={booking.event.startsAt}>{displayStart(booking.event.startsAt)}</time>
            </dd>
          </div>
          <div>
            <dt className="font-bold text-muted">General admission</dt>
            <dd className="mt-1 font-semibold">{ticketCount(booking.tickets)}</dd>
          </div>
          <div>
            <dt className="font-bold text-muted">Booking total</dt>
            <dd className="mt-1 font-semibold">{displayPrice(booking.totalPriceMinor)}</dd>
          </div>
        </dl>
        <dl className="border-t border-dashed border-rule px-4 py-4 text-sm sm:px-6">
          <dt className="font-bold text-muted">Booking reference</dt>
          <dd className="mt-1 break-all font-mono">{booking.id}</dd>
        </dl>
      </section>
      <div className="ticket-actions mt-5 flex flex-wrap justify-end gap-2">
        <button className="secondary-action" type="button" onClick={onClose}>Close ticket</button>
        <button className="secondary-action" type="button" onClick={() => downloadCalendarEvent(booking)}>Add to calendar</button>
        <button className="primary-action" type="button" onClick={() => window.print()}>Print or save PDF</button>
      </div>
    </Modal>,
    document.body,
  );
}
