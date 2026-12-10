import type { ReactNode } from "react";

import { ticketCount } from "../bookings/api";
import type { EventRecord } from "./api";
import { displayPrice, displayStart } from "./format";

export function EventCard({ event, controls, showManagementDetails = false }: { event: EventRecord; controls?: ReactNode; showManagementDetails?: boolean }) {
  const headingId = `event-${event.id}`;
  const started = new Date(event.startsAt).getTime() <= Date.now();

  return (
    <article
      aria-labelledby={headingId}
      className="ticket event-card grid min-w-0 gap-5 rounded-lg border border-rule bg-surface p-5 sm:p-6"
    >
      <div className="min-w-0">
        <p className="mb-2 text-sm font-bold text-rust [overflow-wrap:anywhere]">{event.category}</p>
        <h2 id={headingId} className="font-display text-2xl leading-tight font-semibold [overflow-wrap:anywhere]">{event.name}</h2>
        <p className="mt-2 text-sm text-muted [overflow-wrap:anywhere]">{event.venue}</p>
        <time className="mt-3 block text-sm font-semibold text-ink" dateTime={event.startsAt}>
          {displayStart(event.startsAt)}
        </time>
        {showManagementDetails && <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">Code {event.eventCode}</p>}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 border-t border-dashed border-rule pt-4">
        <p className="font-display text-xl font-semibold">{displayPrice(event.ticketPriceMinor)}</p>
        <span className={`rounded-md px-2.5 py-1 text-sm font-bold ${started || event.seatsAvailable === 0 ? "bg-unavailable" : "bg-available"}`}>
          {started ? "Event started" : event.seatsAvailable === 0 ? "Sold out" : `${ticketCount(event.seatsAvailable)} available`}
        </span>
        {started && showManagementDetails && <p className="text-sm text-muted">{event.seatsAvailable} seats remaining</p>}
      </div>
      {controls}
    </article>
  );
}
