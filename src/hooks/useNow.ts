"use client";
import { useEffect, useState } from "react";

/**
 * The time the cards are judged against (overdue, "due this week", due text): ticks each minute and when the
 * tab comes back into view, so a board left open overnight doesn't keep yesterday's labels.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return now;
}
