import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False on the server and during hydration, true afterwards. A view inside a Suspense boundary can hydrate after
 * a query outside it (MainLayout's unread count) already filled the cache; rendering that data before hydration
 * ends would not match the server's HTML. R4: `/notifications` waits for this before it shows data.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
