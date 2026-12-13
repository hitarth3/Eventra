import { useEffect, useRef, useState } from "react";

import { useBookingAttempts } from "../bookings/attempts";
import { MyBookingsPage } from "../bookings/MyBookingsPage";
import type { Session } from "../identity/api";
import { AdminEventsPage } from "./AdminEventsPage";
import { CatalogPage } from "./CatalogPage";

type WorkspaceProps = { session: Session; onSignOut: () => void; onAuthLost: () => void };

export function EventsWorkspace({ session, onSignOut, onAuthLost }: WorkspaceProps) {
  const [view, setView] = useState<"catalog" | "bookings" | "manage">("catalog");
  const heading = useRef<HTMLHeadingElement>(null);
  const { attempts, remember, forget } = useBookingAttempts(session.user.id);
  const isAdmin = session.user.role === "admin";
  const title = { catalog: "Explore events", bookings: "My Bookings", manage: "Manage events" }[view];

  useEffect(() => {
    heading.current?.focus();
  }, [view]);

  const props = { token: session.accessToken, onAuthLost };
  const recovery = { attempts, rememberAttempt: remember, forgetAttempt: forget };
  return (
    <>
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto flex min-h-20 max-w-6xl flex-wrap items-center justify-between gap-x-5 gap-y-2 px-5 py-3 sm:px-8">
          <span className="font-display text-3xl font-semibold tracking-tight text-rust sm:text-4xl">Eventra</span>
          <nav aria-label="Events" className="flex flex-wrap items-center gap-2">
            <button type="button" className="workspace-nav" aria-current={view === "catalog" ? "page" : undefined}
              onClick={() => setView("catalog")}>Explore events</button>
            <button type="button" className="workspace-nav" aria-current={view === "bookings" ? "page" : undefined}
              onClick={() => setView("bookings")}>My Bookings</button>
            {isAdmin && <button type="button" className="workspace-nav" aria-current={view === "manage" ? "page" : undefined}
              onClick={() => setView("manage")}>Manage events</button>}
          </nav>
          <div className="flex min-w-0 max-w-full items-center gap-x-3">
            <span className="max-w-52 min-w-0 truncate text-sm text-muted" title={session.user.email}>{session.user.email}</span>
            <button type="button" className="workspace-nav shrink-0" onClick={onSignOut}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <h1 ref={heading} tabIndex={-1} data-page={view} className="workspace-title font-display">
          {title}
        </h1>
        {view === "catalog" && <CatalogPage {...props} {...recovery} onOpenBookings={() => setView("bookings")} />}
        {view === "bookings" && <MyBookingsPage {...props} {...recovery} onExplore={() => setView("catalog")} />}
        {view === "manage" && isAdmin && <AdminEventsPage {...props} />}
      </main>
    </>
  );
}
