import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import fixture from "@/app/contracts/__fixtures__/preferences.json";
import type { NotificationPreferences } from "@/app/contracts/responses";

vi.mock("@/app/api/userRequests", () => ({ updatePreferences: vi.fn(), getPreferences: vi.fn() }));

import { updatePreferences } from "@/app/api/userRequests";
import { qk } from "../keys";
import { setShortcutsOptions } from "../shortcuts";

const ME = "u1";
const OFF = { single: false, tips: true, keys: { done: "G" } };
const save = vi.mocked(updatePreferences);
let qc: QueryClient;
const shown = () => qc.getQueryData<NotificationPreferences>(qk.preferences(ME))?.shortcuts;
const run = (v: typeof OFF) => qc.getMutationCache().build(qc, setShortcutsOptions(qc, ME)).execute(v);

describe("FEAT-34 saving my keys", () => {
  beforeEach(() => {
    qc = new QueryClient();
    qc.setQueryData(qk.preferences(ME), fixture.data as unknown as NotificationPreferences);
    save.mockReset();
  });
  it("shows at once and sends the whole set", async () => {
    save.mockResolvedValue({ ok: true, data: { ...fixture.data, shortcuts: OFF } } as never);
    const done = run(OFF);
    await vi.waitFor(() => expect(shown()).toEqual(OFF));
    await done;
    expect(save).toHaveBeenCalledWith({ shortcuts: OFF });
  });
  it("puts the old ones back when it fails", async () => {
    save.mockResolvedValue({ ok: false, kind: "network" } as never);
    await expect(run(OFF)).rejects.toBeDefined();
    expect(shown()).toBeNull();
  });
  it("leaves a newer change alone when an older save fails", async () => {
    const newer = { ...OFF, tips: false };
    save.mockImplementation(async () => {
      qc.setQueryData<NotificationPreferences>(qk.preferences(ME), (d) => d && { ...d, shortcuts: newer });
      return { ok: false, kind: "network" } as never;
    });
    await expect(run(OFF)).rejects.toBeDefined();
    expect(shown()).toEqual(newer);
  });
});
