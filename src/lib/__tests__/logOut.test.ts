import { afterEach, expect, it, vi } from "vitest";
import { clearListCaches } from "../logOut";

afterEach(() => vi.unstubAllGlobals());

it("logging out forgets the lists' tags, orders and filters, and keeps the rest", () => {
  const kept = { "gid:quick-add-queue": "[]", "gid:stars:view:today": "all" };
  const store: Record<string, unknown> = { ...kept, "gid:tags:U1": "a", "gid:sorts:U1": "b", "gid:table-views:U1": "c" };
  Object.defineProperty(store, "removeItem", { value: (k: string) => void delete store[k], enumerable: false });
  vi.stubGlobal("window", { localStorage: store });
  clearListCaches();
  expect(store).toEqual(kept);
});
