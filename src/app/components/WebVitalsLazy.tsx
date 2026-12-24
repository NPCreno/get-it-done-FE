"use client";
import { useEffect, useState, type ComponentType } from "react";

/**
 * PERF-03: the vitals reporter is fetched after the page has hydrated, so it adds nothing to any page's first load
 * (a plain `import()`: `next/dynamic` would itself add 1.6 KiB to every page). The metrics are still complete: the
 * browser keeps the paint and layout-shift entries it saw before (buffered observers).
 */
export default function WebVitalsLazy() {
  const [Reporter, setReporter] = useState<ComponentType | null>(null);
  useEffect(() => {
    let live = true;
    import("./WebVitals").then(
      (m) => {
        if (live) setReporter(() => m.default);
      },
      () => {}
    );
    return () => {
      live = false;
    };
  }, []);
  return Reporter ? <Reporter /> : null;
}
