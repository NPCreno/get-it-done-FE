"use client";
import { catchError, type ErrorInfo } from "next/error";
import { AlertTriangle } from "lucide-react";
import { ERROR_COPY } from "./errorCopy";

/**
 * ARCH-04: one widget's error boundary (Today's cards, the Bulletin widgets). A widget that throws while
 * rendering shows this card in its own frame; the rest of the page keeps working. "Try again" resets only this
 * boundary (no refetch of the page). Next's `catchError` lets `redirect()`/`notFound()` through and clears the
 * error on a client navigation. Fills its slot (`h-full`), like the cards it stands in for.
 */
export function WidgetFallback({ name, onRetry }: { name: string; onRetry: () => void }) {
  return (
    <section
      data-widget-error
      className="flex h-full min-h-[120px] w-full flex-col items-center justify-center gap-3 rounded-[var(--dash-r-card)] border border-dashed border-th-edge bg-surface-raised p-4 text-center"
    >
      <AlertTriangle aria-hidden="true" className="size-6 shrink-0 text-th-danger-t" />
      <p role="status" className="text-sm leading-5 text-th-ink-sub">
        {ERROR_COPY.widget(name)}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 items-center justify-center rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface-raised px-4 text-sm font-semibold text-th-ink-hd hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        {ERROR_COPY.retry}
      </button>
    </section>
  );
}

function Fallback({ name }: { name: string }, { reset }: ErrorInfo) {
  return <WidgetFallback name={name} onRetry={reset} />;
}

/** `<WidgetBoundary name="Trend">…</WidgetBoundary>`: `name` is the widget's display name, client-authored. */
const WidgetBoundary = catchError(Fallback);
export default WidgetBoundary;
