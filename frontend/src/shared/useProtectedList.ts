import { useEffect, useState } from "react";

import { HttpError, requestJson } from "./http";

type Result<T> =
  | { status: "loading" }
  | { status: "ready"; items: T[] }
  | { status: "error"; message: string };

export function useProtectedList<T>(
  token: string, path: string, onAuthLost: () => void, errorMessage: string,
) {
  const [result, setResult] = useState<Result<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setResult({ status: "loading" });
    requestJson<T[]>(path, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then((items) => {
      if (!controller.signal.aborted) setResult({ status: "ready", items });
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof HttpError && error.status === 401) {
        onAuthLost();
        return;
      }
      const message = error instanceof HttpError && error.message ? error.message : errorMessage;
      setResult({ status: "error", message });
    });
    return () => controller.abort();
  }, [token, path, attempt, onAuthLost, errorMessage]);

  return { result, reload: () => setAttempt((value) => value + 1) };
}
