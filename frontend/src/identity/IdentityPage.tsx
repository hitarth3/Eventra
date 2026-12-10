import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { AuthError, registerAccount, signIn } from "./api";
import type { Session } from "./api";

type Mode = "login" | "register";

export function IdentityPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<AuthError | null>(null);

  const panel = session ? "account" : mode;
  const previousPanel = useRef(panel);
  const heading = useRef<HTMLHeadingElement>(null);
  const inFlight = useRef(false);
  const registering = mode === "register";
  const title = session ? "You’re signed in" : registering ? "Create your account" : "Sign in";

  useEffect(() => {
    if (previousPanel.current !== panel) {
      heading.current?.focus();
      previousPanel.current = panel;
    }
  }, [panel]);

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => {
      setSession(null);
      setNote("Your session expired. Sign in to continue.");
    }, session.expiresIn * 1_000);
    return () => window.clearTimeout(timer);
  }, [session]);

  function changeMode(nextMode: Mode) {
    setMode(nextMode);
    setPassword("");
    setNote("");
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    setNote("");

    const credentials = { email: email.trim(), password };
    try {
      if (registering) {
        const user = await registerAccount(credentials);
        setEmail(user.email);
        changeMode("login");
        setNote("Your account is ready. Sign in to continue.");
      } else {
        const authenticated = await signIn(credentials);
        setEmail(authenticated.user.email);
        setPassword("");
        setSession(authenticated);
      }
    } catch (issue) {
      setError(issue instanceof AuthError
        ? issue
        : new AuthError("Could not connect to Eventra. Please try again."));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <header className="border-b border-rule">
        <div className="mx-auto flex min-h-20 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <span className="font-display text-4xl font-semibold tracking-tight text-rust">Eventra</span>
          <span className="hidden text-sm font-semibold text-muted sm:inline">Event ticket booking</span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-16 lg:py-24">
        <section className="ticket grid overflow-hidden rounded-lg border border-rule lg:grid-cols-[0.9fr_1.1fr]" aria-labelledby="identity-title">
          <div className="ticket-intro border-b border-dashed border-rule bg-stub px-5 py-6 sm:px-8 lg:border-b-0 lg:border-r lg:px-11 lg:py-14">
            <p className="max-w-[15ch] font-display text-3xl leading-tight font-semibold lg:text-5xl">Your Eventra account</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted sm:text-base">
              Use one account to discover events and manage your bookings.
            </p>
          </div>
          <div className="min-w-0 bg-surface px-5 py-7 sm:px-8 lg:px-11 lg:py-13">
            <h1 id="identity-title" ref={heading} tabIndex={-1} className="font-display text-3xl font-semibold sm:text-4xl">
              {title}
            </h1>
            {session ? (
              <div className="mt-5">
                <p className="break-all text-muted">{session.user.email}</p>
                <button className="primary-action mt-6" type="button" onClick={() => {
                  setSession(null);
                  setNote("You’re signed out.");
                }}>Sign out</button>
              </div>
            ) : (
              <>
                {note && <p className="form-message mt-4" role="status">{note}</p>}
                {error && <p className="form-message form-error mt-4" role="alert">{error.message}</p>}
                <form className="mt-6 space-y-5" onSubmit={submit} aria-busy={pending}>
                  <div>
                    <label className="field-label" htmlFor="email">Email address</label>
                    <input
                      className="field-input" id="email" name="email" type="email"
                      autoComplete="username" autoCapitalize="none" required maxLength={254}
                      value={email} onChange={(event) => setEmail(event.target.value)}
                      aria-invalid={Boolean(error?.fields.email)}
                      aria-describedby={error?.fields.email ? "email-error" : undefined}
                    />
                    {error?.fields.email && <p id="email-error" className="field-error">{error.fields.email}</p>}
                  </div>
                  <div>
                    <label className="field-label" htmlFor="password">Password</label>
                    <input
                      className="field-input" id="password" name="password" type="password"
                      autoComplete={registering ? "new-password" : "current-password"}
                      required minLength={registering ? 12 : undefined} maxLength={128}
                      value={password} onChange={(event) => setPassword(event.target.value)}
                      aria-invalid={Boolean(error?.fields.password)}
                      aria-describedby={error?.fields.password ? "password-error" : registering ? "password-hint" : undefined}
                    />
                    {error?.fields.password && <p id="password-error" className="field-error">{error.fields.password}</p>}
                    {registering && <p id="password-hint" className="mt-2 text-sm text-muted">Use at least 12 characters.</p>}
                  </div>
                  <button className="primary-action w-full" type="submit" disabled={pending}>
                    {pending ? (registering ? "Creating account…" : "Signing in…") : (registering ? "Create account" : "Sign in")}
                  </button>
                </form>
                <div className="mt-5 flex flex-wrap items-center gap-x-2 border-t border-rule pt-2 text-sm">
                  <span className="text-muted">{registering ? "Already registered?" : "New to Eventra?"}</span>
                  <button
                    className="min-h-11 font-bold text-rust underline underline-offset-4 disabled:opacity-60"
                    type="button" disabled={pending} onClick={() => changeMode(registering ? "login" : "register")}
                  >
                    {registering ? "Go to sign in" : "Create an account"}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
