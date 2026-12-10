import { useEffect, useRef, useState } from "react";

import { MyBookingsPage } from "../bookings/MyBookingsPage";
import type { Session } from "../identity/api";
import { AdminEventsPage } from "./AdminEventsPage";
import { CatalogPage } from "./CatalogPage";

type WorkspaceProps = { session: Session; onSignOut: () => void; onAuthLost: () => void };

export function EventsWorkspace({ session, onSignOut, onAuthLost }: WorkspaceProps) {
  const [view, setView] = useState<"catalog" | "bookings" | "manage">("catalog");
  const heading = useRef<HTMLHeadingElement>(null);
  const isAdmin = session.user.role === "admin";
  const title = { catalog: "Explore events", bookings: "My Bookings", manage: "Manage events" }[view];

  useEffect(() => {
    heading.current?.focus();
  }, [view]);

  const props = { token: session.accessToken, onAuthLost };
  return (
    <>
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto flex min-h-20 max-w-6xl flex-wrap items-center justify-between gap-x-5 gap-y-2 px-5 py-3 sm:px-8">
          <span className="font-display text-4xl font-semibold tracking-tight text-rust">Eventra</span>
          <nav aria-label="Events" className="flex flex-wrap items-center gap-2">
            <button type="button" className="workspace-nav" aria-current={view === "catalog" ? "page" : undefined}
              onClick={() => setView("catalog")}>Explore events</button>
            <button type="button" className="workspace-nav" aria-current={view === "bookings" ? "page" : undefined}
              onClick={() => setView("bookings")}>My Bookings</button>
            {isAdmin && <button type="button" className="workspace-nav" aria-current={view === "manage" ? "page" : undefined}
              onClick={() => setView("manage")}>Manage events</button>}
          </nav>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3">
            <span className="max-w-52 text-sm text-muted [overflow-wrap:anywhere]">{session.user.email}</span>
            <button type="button" className="workspace-nav" onClick={onSignOut}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <h1 ref={heading} tabIndex={-1} className="mb-6 font-display text-4xl leading-tight font-semibold sm:text-5xl">
          {title}
        </h1>
        {view === "catalog" && <CatalogPage {...props} onOpenBookings={() => setView("bookings")} />}
        {view === "bookings" && <MyBookingsPage {...props} />}
        {view === "manage" && isAdmin && <AdminEventsPage {...props} />}
      </main>
    </>
  );
}
