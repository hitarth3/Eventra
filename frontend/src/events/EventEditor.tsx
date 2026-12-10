import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { HttpError } from "../shared/http";
import { requestEvents } from "./api";
import type { EventDetails, EventRecord } from "./api";
import { istDateTimeInput, priceInPaise } from "./format";

export type EventAction =
  | { kind: "create" }
  | { kind: "edit" | "seats" | "delete"; event: EventRecord };

const dialogCopy = {
  create: { title: "Create event", submit: "Create event", success: "Event created." },
  edit: { title: "Edit event", submit: "Save changes", success: "Event updated." },
  seats: { title: "Add seats", submit: "Add seats", success: "Seats added." },
  delete: { title: "Delete event", submit: "Delete event", success: "Event deleted." },
};

type EditorProps = {
  action: EventAction;
  token: string;
  onClose: (message?: string) => void;
  onAuthLost: () => void;
};

export function EventEditor({ action, token, onClose, onAuthLost }: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const copy = dialogCopy[action.kind];
  const existing = action.kind === "create" ? undefined : action.event;
  const startInput = existing ? istDateTimeInput(existing.startsAt) : "";

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const data = new FormData(event.currentTarget);
    const read = (name: string) => String(data.get(name) ?? "").trim();
    inFlight.current = true;
    setPending(true);
    setError("");

    try {
      if (action.kind === "delete") {
        await requestEvents<void>(token, `/${action.event.id}`, { method: "DELETE" });
      } else if (action.kind === "seats") {
        await requestEvents<EventRecord>(token, `/${action.event.id}/add-seats`, {
          method: "POST", body: JSON.stringify({ seats: Number(read("seats")) }),
        });
      } else {
        const start = read("startsAt");
        const details: EventDetails = {
          eventCode: read("eventCode"),
          name: read("name"),
          venue: read("venue"),
          category: read("category"),
          startsAt: existing && start === startInput ? existing.startsAt : `${start}:00+05:30`,
          ticketPriceMinor: priceInPaise(read("price")),
        };
        const creating = action.kind === "create";
        await requestEvents<EventRecord>(token, creating ? "" : `/${action.event.id}`, {
          method: creating ? "POST" : "PUT",
          body: JSON.stringify(creating ? { ...details, seatsAvailable: Number(read("seats")) } : details),
        });
      }
      onClose(copy.success);
    } catch (issue) {
      if (issue instanceof HttpError && issue.status === 401) {
        onAuthLost();
      } else if (issue instanceof HttpError && issue.status < 500 && issue.message) {
        setError(issue.message);
      } else if (issue instanceof Error && !(issue instanceof HttpError) && !(issue instanceof TypeError)) {
        setError(issue.message);
      } else {
        setError("Could not confirm the change. Refresh the event list before trying again.");
      }
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="event-dialog fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-lg border border-rule bg-surface p-5 text-ink sm:p-7"
      aria-labelledby="editor-heading"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
    >
      <h2 id="editor-heading" className="font-display text-3xl font-semibold">{copy.title}</h2>
      {error && <p className="form-message form-error mt-4" role="alert">{error}</p>}
      <form className="mt-5 space-y-5" onSubmit={save} aria-busy={pending}>
        <fieldset disabled={pending} className="min-w-0 space-y-4">
          {action.kind === "delete" && (
            <p className="text-muted [overflow-wrap:anywhere]">
              This removes the event from the catalog. Its code remains reserved and existing bookings stay in attendees’ history.
              <strong className="mt-2 block text-ink">{action.event.name}</strong>
            </p>
          )}
          {action.kind === "seats" && (
            <>
              <p className="text-sm text-muted [overflow-wrap:anywhere]">
                {action.event.name} · {action.event.seatsAvailable} seats currently available
              </p>
              <label className="field-label">Seats to add
                <input className="field-input" name="seats" type="number" min={1} max={1_000_000} step={1} required />
              </label>
            </>
          )}
          {(action.kind === "edit" || action.kind === "create") && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field-label">Event code
                <input className="field-input" name="eventCode" defaultValue={existing?.eventCode} maxLength={40} required />
              </label>
              <label className="field-label">Event name
                <input className="field-input" name="name" defaultValue={existing?.name} maxLength={160} required />
              </label>
              <label className="field-label">Venue
                <input className="field-input" name="venue" defaultValue={existing?.venue} maxLength={160} required />
              </label>
              <label className="field-label">Category
                <input className="field-input" name="category" defaultValue={existing?.category} maxLength={80} required />
              </label>
              <label className="field-label">Start date and time (IST)
                <input className="field-input" name="startsAt" type="datetime-local" defaultValue={startInput} required />
              </label>
              <label className="field-label">Ticket price (₹)
                <input className="field-input" name="price" type="number" min={0} max={1_000_000} step="0.01"
                  defaultValue={existing ? existing.ticketPriceMinor / 100 : undefined} required />
              </label>
              {action.kind === "create" && (
                <label className="field-label">Initial seats
                  <input className="field-input" name="seats" type="number" min={0} max={1_000_000} step={1} required />
                </label>
              )}
            </div>
          )}
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2">
          <button className="secondary-action" type="button" disabled={pending} onClick={() => onClose()}>
            {action.kind === "delete" ? "Keep event" : "Cancel"}
          </button>
          <button className="primary-action" type="submit" disabled={pending}>
            {pending ? "Saving…" : copy.submit}
          </button>
        </div>
      </form>
    </dialog>
  );
}
