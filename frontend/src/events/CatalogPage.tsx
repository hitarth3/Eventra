import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { BookingTicketDialog } from "../bookings/BookingTicketDialog";
import { BookTicketsDialog } from "../bookings/BookTicketsDialog";
import type { BookingRecord } from "../bookings/api";
import type { BookingRecovery } from "../bookings/BookingAttempts";
import { useEventClock } from "../shared/useEventClock";
import { useProtectedList } from "../shared/useProtectedList";
import type { EventRecord } from "./api";
import { EventCard } from "./EventCard";
import { displayPrice, istDateBoundary, priceInPaise } from "./format";

export type EventPageProps = { token: string; onAuthLost: () => void };

export function CatalogPage({
  token, onAuthLost, onOpenBookings, attempts, rememberAttempt, forgetAttempt,
}: EventPageProps & BookingRecovery & { onOpenBookings: () => void }) {
  const [query, setQuery] = useState("");
  const [formError, setFormError] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const [selected, setSelected] = useState<EventRecord | null>(null);
  const [viewTicket, setViewTicket] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingRecord | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const results = useRef<HTMLElement>(null);
  const { result, reload } = useProtectedList<EventRecord>(
    token, query ? `/api/events/search?${query}` : "/api/events", onAuthLost, "Could not load events.",
  );
  const items = result.status === "ready" ? result.items : [];
  const now = useEventClock([...items.map((event) => event.startsAt), ...(selected ? [selected.startsAt] : [])]);
  const shown = availableOnly ? items.filter((event) =>
    event.seatsAvailable > 0 && Date.parse(event.startsAt) > now,
  ) : items;

  useEffect(() => {
    if (!query && result.status === "ready") {
      setCategories([...new Set(result.items.map((event) => event.category))].sort());
    }
  }, [query, result]);

  function pickCategory(category: string) {
    const field = form.current?.elements.namedItem("category");
    if (!(field instanceof HTMLInputElement)) return;
    field.value = category;
    form.current?.requestSubmit();
  }

  function dismiss(restoreTrigger = true) {
    setSelected(null);
    const previous = trigger.current;
    requestAnimationFrame(() => {
      if (restoreTrigger && previous?.isConnected && !previous.disabled) previous.focus();
      else results.current?.focus();
    });
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (name: string) => String(data.get(name) ?? "").trim();

    try {
      const params = new URLSearchParams();
      for (const field of ["name", "venue", "category"]) {
        const value = read(field);
        if (value) params.set(field, value);
      }
      const from = read("from");
      const through = read("through");
      if (from && through && from > through) throw new Error("Through date must be on or after From date.");
      if (from) params.set("startsFrom", istDateBoundary(from));
      if (through) params.set("startsBefore", istDateBoundary(through, true));
      const min = read("min");
      const max = read("max");
      const minimum = min ? priceInPaise(min) : undefined;
      const maximum = max ? priceInPaise(max) : undefined;
      if (minimum !== undefined && maximum !== undefined && minimum > maximum) {
        throw new Error("Minimum price cannot exceed maximum price.");
      }
      if (minimum !== undefined) params.set("minPriceMinor", String(minimum));
      if (maximum !== undefined) params.set("maxPriceMinor", String(maximum));
      const applied = params.toString();
      if (applied === query) reload();
      setQuery(applied);
      setActiveCategory(read("category"));
      setFormError("");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Check the filters and try again.");
    }
  }

  function clear() {
    form.current?.reset();
    setFormError("");
    setActiveCategory("");
    setAvailableOnly(false);
    if (!query) reload();
    setQuery("");
  }

  return (
    <>
      <div className="catalog-panel">
        <form ref={form} onSubmit={search}>
          {formError && <p className="form-message form-error mb-4" role="alert">{formError}</p>}
          <div className="catalog-search">
            <label className="field-label min-w-0">Event name
              <input className="field-input" name="name" type="search" maxLength={160} placeholder="Search by event name" />
            </label>
            <button className="primary-action" type="submit">Search events</button>
            <button className="secondary-action" type="button" onClick={clear}>Clear filters</button>
          </div>
          <details className="catalog-advanced">
            <summary className="cursor-pointer py-3 text-sm font-bold">Search and filters</summary>
            <div className="grid gap-4 pb-4 sm:grid-cols-2 xl:grid-cols-3">
              <label className="field-label">Venue<input className="field-input" name="venue" maxLength={160} /></label>
              <label className="field-label">Category<input className="field-input" name="category" maxLength={80} /></label>
              <label className="field-label">From date<input className="field-input" name="from" type="date" /></label>
              <label className="field-label">Through date<input className="field-input" name="through" type="date" /></label>
              <label className="field-label">Minimum price (₹)<input className="field-input" name="min" type="number" min={0} max={1_000_000} step="0.01" /></label>
              <label className="field-label">Maximum price (₹)<input className="field-input" name="max" type="number" min={0} max={1_000_000} step="0.01" /></label>
            </div>
          </details>
          {categories.length > 0 && (
            <div className="catalog-chips" role="group" aria-label="Event categories">
              {["", ...categories].map((category) => (
                <button key={category} className="filter-chip" type="button"
                  aria-pressed={activeCategory.toLowerCase() === category.toLowerCase()}
                  onClick={() => pickCategory(category)}>{category || "All categories"}</button>
              ))}
            </div>
          )}
        </form>
      </div>

      <section ref={results} tabIndex={-1} aria-label="Catalog results" className="mt-8">
        {confirmation && (
          <div className="confirmation-panel">
            <div role="status">
              <p className="font-display text-xl font-semibold">Booking confirmed.</p>
              <p className="text-sm">{confirmation.event.name} · {displayPrice(confirmation.totalPriceMinor)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="primary-action text-sm" type="button" onClick={() => setViewTicket(true)}>View ticket</button>
              <button className="secondary-action" type="button" onClick={onOpenBookings}>View My Bookings</button>
            </div>
          </div>
        )}
        {result.status === "loading" && <p role="status" className="text-muted">Loading events…</p>}
        {result.status === "error" && (
          <div className="form-message form-error" role="alert">
            <p>{result.message}</p>
            <button className="secondary-action mt-3" type="button" onClick={reload}>Try again</button>
          </div>
        )}
        {result.status === "ready" && (
          <>
            <div className="catalog-results-bar">
              <p className="text-sm font-bold text-muted" role="status">
                {`${shown.length} ${shown.length === 1 ? "event" : "events"}`}
              </p>
              <label className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} />
                Tickets available only
              </label>
            </div>
            {shown.length === 0 && (
              <div className="empty-state">
                <p className="font-display text-2xl font-semibold">
                  {query || availableOnly ? "No events match your filters." : "No upcoming events."}
                </p>
                {(query || availableOnly) && <button className="secondary-action mt-3" type="button" onClick={clear}>Reset search</button>}
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {shown.map((event) => {
                const uncertain = attempts.some((attempt) => attempt.eventId === event.id && attempt.state === "uncertain");
                const unavailable = !uncertain && (event.seatsAvailable === 0 || Date.parse(event.startsAt) <= now);
                return (
                  <EventCard key={event.id} event={event} controls={
                    <button className={unavailable ? "unavailable-action" : "primary-action w-full"} type="button"
                      disabled={unavailable}
                      onClick={(click) => {
                        if (uncertain) {
                          onOpenBookings();
                          return;
                        }
                        trigger.current = click.currentTarget;
                        setConfirmation(null);
                        setSelected(event);
                      }}>{uncertain ? "Check booking status" : unavailable ? "Unavailable" : "Book"}</button>
                  } />
                );
              })}
            </div>
          </>
        )}
      </section>
      {viewTicket && confirmation &&
        <BookingTicketDialog booking={confirmation} onClose={() => setViewTicket(false)} />}
      {selected && <BookTicketsDialog event={selected} token={token}
        started={Date.parse(selected.startsAt) <= now}
        onBooked={(booking) => {
          setConfirmation(booking);
          dismiss(false);
          reload();
        }}
        onClose={() => dismiss()} onAuthLost={onAuthLost} onInventoryChange={reload}
        onOpenBookings={onOpenBookings} rememberAttempt={rememberAttempt} forgetAttempt={forgetAttempt}
      />}
    </>
  );
}
