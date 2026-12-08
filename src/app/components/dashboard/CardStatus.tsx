"use client";
import LoadError from "@/app/components/LoadError";
import type { LoadState } from "@/lib/query/loadState";

/** What a card needs to show its loading, error and refresh-failure states. */
export interface CardLoad {
  state: LoadState<unknown>;
  onRetry: () => void;
  retrying: boolean;
}

/** Loading: a text-free skeleton. Error: the card's `LoadError`. Ready or empty: nothing (the card draws itself). */
export function CardStatus({ load, widget, minHeight = 160 }: { load: CardLoad; widget: string; minHeight?: number }) {
  const { state } = load;
  if (state.status === "loading") {
    return (
      <div aria-busy="true" className="flex w-full flex-1 animate-pulse items-center justify-center" style={{ minHeight }}>
        <span className="sr-only">Loading {widget}</span>
        <div className="h-24 w-full max-w-[220px] rounded-card bg-th-skeleton" />
      </div>
    );
  }
  if (state.status === "error") {
    return <LoadError widget={widget} failure={state.failure} onRetry={load.onRetry} retrying={load.retrying} />;
  }
  return null;
}

/** A failed background refetch over data that is still shown. */
export function CardRefreshFailure({ load, widget }: { load: CardLoad; widget: string }) {
  const { state } = load;
  if (state.status !== "ready" || !state.refreshFailure) return null;
  return <LoadError widget={widget} failure={state.refreshFailure} onRetry={load.onRetry} retrying={load.retrying} variant="compact" />;
}

export const isSettled = (load: CardLoad) => load.state.status === "ready" || load.state.status === "empty";
