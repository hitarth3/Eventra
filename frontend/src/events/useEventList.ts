import { useEffect, useState } from "react";

import { HttpError } from "../shared/http";
import { requestEvents } from "./api";
import type { EventRecord } from "./api";

type Result =
  | { status: "loading" }
  | { status: "ready"; events: EventRecord[] }
  | { status: "error"; message: string };

export function useEventList(token: string, path: string, onAuthLost: () => void) {
  const [result, setResult] = useState<Result>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setResult({ status: "loading" });
    requestEvents<EventRecord[]>(token, path, { signal: controller.signal })
      .then((events) => {
        if (!controller.signal.aborted) setResult({ status: "ready", events });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof HttpError && error.status === 401) {
          onAuthLost();
          return;
        }
        const message = error instanceof HttpError && error.message
          ? error.message
          : "Could not load events.";
        setResult({ status: "error", message });
      });
    return () => controller.abort();
  }, [token, path, attempt, onAuthLost]);

  return { result, reload: () => setAttempt((value) => value + 1) };
}
