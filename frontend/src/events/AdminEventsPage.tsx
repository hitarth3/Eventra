import { useRef, useState } from "react";

import { useProtectedList } from "../shared/useProtectedList";
import type { EventRecord } from "./api";
import type { EventPageProps } from "./CatalogPage";
import { EventCard } from "./EventCard";
import { EventEditor } from "./EventEditor";
import type { EventAction } from "./EventEditor";

export function AdminEventsPage({ token, onAuthLost }: EventPageProps) {
  const [action, setAction] = useState<EventAction | null>(null);
  const [notice, setNotice] = useState("");
  const trigger = useRef<HTMLElement | null>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const { result, reload } = useProtectedList<EventRecord>(
    token, "/api/events/admin", onAuthLost, "Could not load events.",
  );

  function open(next: EventAction, button: HTMLElement) {
    trigger.current = button;
    setNotice("");
    setAction(next);
  }

  function close(message?: string) {
    setAction(null);
    if (message) {
      setNotice(message);
      reload();
    }
    requestAnimationFrame(() => {
      const previous = trigger.current;
      if (!message && previous?.isConnected) previous.focus();
      else createButton.current?.focus();
    });
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        <button ref={createButton} className="primary-action" type="button"
          onClick={(event) => open({ kind: "create" }, event.currentTarget)}>Create event</button>
        <button className="secondary-action" type="button" onClick={reload}>Refresh events</button>
      </div>
      {notice && <p className="form-message mb-4" role="status">{notice}</p>}
      {result.status === "loading" && <p role="status" className="text-muted">Loading events…</p>}
      {result.status === "error" && <p className="form-message form-error" role="alert">{result.message}</p>}
      {result.status === "ready" && (result.items.length === 0 ? (
        <p className="text-muted">No events to manage.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {result.items.map((event) => (
            <EventCard key={event.id} event={event} showManagementDetails controls={
              <div className="flex flex-wrap gap-2">
                <button className="secondary-action" type="button"
                  onClick={(click) => open({ kind: "edit", event }, click.currentTarget)}>Edit</button>
                <button className="secondary-action" type="button"
                  onClick={(click) => open({ kind: "seats", event }, click.currentTarget)}>Add seats</button>
                <button className="secondary-action text-rust-dark" type="button"
                  onClick={(click) => open({ kind: "delete", event }, click.currentTarget)}>Delete</button>
              </div>
            } />
          ))}
        </div>
      ))}
      {action && <EventEditor action={action} token={token} onClose={close} onAuthLost={onAuthLost} />}
    </>
  );
}
