import { afterEach, describe, expect, it } from "vitest";
import { DRAFT_MS } from "@/lib/quickAdd";
import { clearDraft, readDraft, saveDraft } from "../quickDraftStore";
import { idIn } from "../useQuickCreate";
import { EMPTY_SMART } from "../useSmartText";

const typed = (text: string) => ({ ...EMPTY_SMART, text });

describe("the closed pop-up's draft", () => {
  afterEach(() => clearDraft());

  it("is kept for ten minutes, for the same account only", () => {
    saveDraft({ userId: "u1", state: typed("pay bill fri"), description: "" }, 0);
    expect(readDraft("u1", DRAFT_MS - 1)?.state.text).toBe("pay bill fri");
    expect(readDraft("u1", DRAFT_MS)).toBeNull();
    saveDraft({ userId: "u1", state: typed("pay bill"), description: "" }, 0);
    expect(readDraft("u2", 1)).toBeNull();
  });

  it("an empty box leaves nothing behind", () => {
    saveDraft({ userId: "u1", state: typed("old"), description: "" }, 0);
    saveDraft({ userId: "u1", state: typed("  "), description: " " }, 1);
    expect(readDraft("u1", 2)).toBeNull();
  });

  it("an added task clears only its own text", () => {
    saveDraft({ userId: "u1", state: typed("next one"), description: "" }, 0);
    clearDraft("pay bill");
    expect(readDraft("u1", 1)?.state.text).toBe("next one");
    clearDraft("next one");
    expect(readDraft("u1", 1)).toBeNull();
  });
});

describe("the created id", () => {
  it("is read from the answer, or null", () => {
    expect(idIn({ task_id: "TSK1" }, "task_id")).toBe("TSK1");
    for (const bad of [null, undefined, "x", {}, { task_id: 4 }, { task_id: "" }]) expect(idIn(bad, "task_id")).toBeNull();
  });
});
