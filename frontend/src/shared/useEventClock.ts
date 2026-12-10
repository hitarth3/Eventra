import { useEffect, useState } from "react";

export function useEventClock(startsAt: string[]) {
  const [now, setNow] = useState(Date.now);
  const next = startsAt.reduce((earliest, start) => {
    const instant = Date.parse(start);
    return instant > now && instant < earliest ? instant : earliest;
  }, Infinity);

  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const delay = Math.max(0, next - Date.now());
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(delay, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [next, now]);

  return now;
}
