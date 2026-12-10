import { useRef, useState } from "react";
import type { FormEvent } from "react";

import { EventCard } from "./EventCard";
import { istDateBoundary, priceInPaise } from "./format";
import { useEventList } from "./useEventList";

export type EventPageProps = { token: string; onAuthLost: () => void };

export function CatalogPage({ token, onAuthLost }: EventPageProps) {
  const [query, setQuery] = useState("");
  const [formError, setFormError] = useState("");
  const [expanded, setExpanded] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const form = useRef<HTMLFormElement>(null);
  const { result, reload } = useEventList(token, query ? `/search?${query}` : "", onAuthLost);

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
      setFormError("");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Check the filters and try again.");
    }
  }

  function clear() {
    form.current?.reset();
    setFormError("");
    if (!query) reload();
    setQuery("");
  }

  return (
    <>
      <details open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}
        className="rounded-lg border border-rule bg-surface">
        <summary className="min-h-11 cursor-pointer px-5 py-3 font-bold">Search and filters</summary>
        <form ref={form} className="space-y-4 border-t border-rule p-5" onSubmit={search}>
          {formError && <p className="form-message form-error" role="alert">{formError}</p>}
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="field-label">Event name<input className="field-input" name="name" maxLength={160} /></label>
            <label className="field-label">Venue<input className="field-input" name="venue" maxLength={160} /></label>
            <label className="field-label">Category<input className="field-input" name="category" maxLength={80} /></label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="field-label">From date<input className="field-input" name="from" type="date" /></label>
            <label className="field-label">Through date<input className="field-input" name="through" type="date" /></label>
            <label className="field-label">Minimum price (₹)<input className="field-input" name="min" type="number" min={0} max={1_000_000} step="0.01" /></label>
            <label className="field-label">Maximum price (₹)<input className="field-input" name="max" type="number" min={0} max={1_000_000} step="0.01" /></label>
          </div>
          <div className="flex flex-wrap gap-3">
            <button className="primary-action" type="submit">Search events</button>
            <button className="secondary-action" type="button" onClick={clear}>Clear filters</button>
          </div>
        </form>
      </details>

      <section aria-label="Catalog results" className="mt-8">
        {result.status === "loading" && <p role="status" className="text-muted">Loading events…</p>}
        {result.status === "error" && (
          <div className="form-message form-error" role="alert">
            <p>{result.message}</p>
            <button className="secondary-action mt-3" type="button" onClick={reload}>Try again</button>
          </div>
        )}
        {result.status === "ready" && (
          <>
            <p className="mb-4 text-sm text-muted" role="status">
              {result.events.length === 0
                ? query ? "No events match your filters." : "No upcoming events."
                : `${result.events.length} ${result.events.length === 1 ? "event" : "events"}`}
            </p>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {result.events.map((event) => <EventCard key={event.id} event={event} />)}
            </div>
          </>
        )}
      </section>
    </>
  );
}
