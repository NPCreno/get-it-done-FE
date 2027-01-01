import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import contract from "@/app/contracts/api-contract.json";
import { SavedDescriptionSchema } from "@/app/contracts/responses";
import { SaveDescriptionRequestSchema } from "@/app/contracts/requests";
import { readDraft, writeDraft } from "../descriptionDraft";
import { EDITING_GONE_MS, editorOf, heardEditing, onEditorChange } from "../descriptionPresence";
import { EDITING_SSE_EVENT, parseEditingEvent } from "../notificationStream";
import { diffWords } from "../textDiff";

describe("FEAT-30 descriptions: the contract", () => {
  it("has the same fields and event", () => {
    const D = contract.descriptions;
    expect(Object.keys(SaveDescriptionRequestSchema.shape)).toEqual(D.fields.saveBody);
    expect(Object.keys(SavedDescriptionSchema.shape)).toEqual(D.fields.saved);
    expect(EDITING_SSE_EVENT).toBe(D.sseEventType);
    expect(EDITING_GONE_MS).toBe(D.editingSeconds * 1000);
  });
  it("reads the editing event, and nothing malformed", () => {
    const e = { task_id: "t", username: "ana", editing: true };
    expect(parseEditingEvent(JSON.stringify(e))).toEqual(e);
    for (const bad of ["", "null", "{}", "[]", JSON.stringify({ ...e, editing: "yes" })]) expect(parseEditingEvent(bad)).toBeNull();
  });
});

describe("FEAT-30 descriptions: who is editing", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  it("knows them until they stop, or go quiet", () => {
    const heard = vi.fn();
    const off = onEditorChange(heard);
    heardEditing({ task_id: "t", username: "ana", editing: true });
    expect(editorOf("t")).toBe("ana");
    vi.advanceTimersByTime(EDITING_GONE_MS - 1);
    heardEditing({ task_id: "t", username: "ana", editing: true });
    vi.advanceTimersByTime(EDITING_GONE_MS - 1);
    expect(editorOf("t")).toBe("ana");
    expect(heard).toHaveBeenCalledTimes(1);
    heardEditing({ task_id: "t", username: "bo", editing: false });
    expect(editorOf("t")).toBe("ana");
    heardEditing({ task_id: "t", username: "ana", editing: false });
    expect(editorOf("t")).toBeNull();
    heardEditing({ task_id: "t", username: "ana", editing: true });
    vi.advanceTimersByTime(EDITING_GONE_MS);
    expect(editorOf("t")).toBeNull();
    off();
  });
});

describe("FEAT-30 descriptions: drafts", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("window", {
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) },
    });
  });
  afterEach(() => void vi.unstubAllGlobals());
  it("keeps one per account and task, and none that says nothing new", () => {
    expect(writeDraft("u", "t", { text: "new", base: "old" })).toBe(true);
    expect(readDraft("u", "t")).toEqual({ text: "new", base: "old" });
    expect(readDraft("v", "t")).toBeNull();
    writeDraft("u", "t", { text: "old", base: "old" });
    expect(store.size).toBe(0);
    store.set("gid:desc-draft:u:t", "{broken");
    expect(readDraft("u", "t")).toBeNull();
  });
});

describe("FEAT-30 descriptions: compare", () => {
  const show = (p: { text: string; changed: boolean }[]) => p.map((x) => (x.changed ? `[${x.text}]` : x.text)).join("");
  it("marks the words only one side has", () => {
    const [a, b] = diffWords("Ship the new page\non Friday", "Ship the old page\non Friday night");
    expect(show(a)).toBe("Ship the [new] page\non Friday");
    expect(show(b)).toBe("Ship the [old] page\non Friday[ night]");
  });
  it("gives both texts back whole", () => {
    const a = "a b c d e f\n- [ ] x\n".repeat(200);
    const b = "a c d x f\n- [x] x\n".repeat(220);
    const [x, y] = diffWords(a, b);
    expect(x.map((p) => p.text).join("")).toBe(a);
    expect(y.map((p) => p.text).join("")).toBe(b);
    expect(diffWords("", "")).toEqual([[], []]);
  });
});
