import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultView } from "@/lib/tableView";
import { qk } from "../keys";

const save = vi.hoisted(() => vi.fn());
vi.mock("@/app/api/taskRequests", async (orig) => ({ ...(await orig<object>()), saveTableView: save }));

import { readTableViewCache, saveTableViewOptions, withView } from "../tableViews";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  save.mockReset();
  vi.stubGlobal("window", { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });
});

const run = (qc: QueryClient, v = { ...defaultView("all"), group: "due" as const }) => qc.getMutationCache().build(qc, saveTableViewOptions(qc, "u1", "all")).execute(v);

describe("FEAT-27 keeping a table's view", () => {
  it("replaces only the view of that table", () => {
    const a = defaultView("all");
    const b = defaultView("project:p1");
    expect(withView([a, b], { ...a, group: "none" })).toEqual([b, { ...a, group: "none" }]);
    expect(withView(undefined, a)).toEqual([a]);
  });

  it("shows at once, and stays on this device when the server refuses", async () => {
    const qc = new QueryClient();
    save.mockResolvedValue({ ok: false, failure: { kind: "http", status: 404, message: "no" } });
    await expect(run(qc)).rejects.toBeTruthy();
    expect(qc.getQueryData<{ group: string }[]>(qk.tableViews("u1"))?.[0].group).toBe("due");
    expect(readTableViewCache("u1")?.[0].group).toBe("due");
    expect(readTableViewCache("u2")).toBeUndefined();
  });

  it("a broken copy on the device is ignored", () => {
    store.set("gid:table-views:u1", '[{"list":1}]');
    expect(readTableViewCache("u1")).toBeUndefined();
  });
});
