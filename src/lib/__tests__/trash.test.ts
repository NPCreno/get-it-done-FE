import { describe, expect, it } from "vitest";
import contract from "@/app/contracts/api-contract.json";
import { TRASH_DAYS, TRASH_KINDS, TrashItemSchema, TrashRestoredSchema, trashIdOf } from "@/app/contracts/trash";
import { TRASH_NOTE } from "@/app/components/ui/overlay";
import { daysLeft, trashDetail, trashWhen } from "../trash";

describe("FEAT-21 trash contract", () => {
  it("matches the BE contract's trash section", () => {
    expect(TRASH_DAYS).toBe(contract.trash.days);
    expect([...TRASH_KINDS]).toEqual(contract.trash.kinds);
    expect(Object.keys(TrashItemSchema.shape).sort()).toEqual([...contract.trash.fields.item].sort());
    expect(Object.keys(TrashRestoredSchema.shape).sort()).toEqual([...contract.trash.fields.restored].sort());
  });

  it("reads the trash id off a delete answer, or null", () => {
    expect(trashIdOf({ task_id: "t", trash_id: "abc" })).toBe("abc");
    expect(trashIdOf({ trash_id: null })).toBeNull();
    expect(trashIdOf({ trash_id: "" })).toBeNull();
    expect(trashIdOf(undefined)).toBeNull();
    expect(trashIdOf("x")).toBeNull();
  });

  it("the delete confirms name the trash", () => {
    expect(TRASH_NOTE).toBe("It stays in Trash for 30 days, so you can restore it.");
  });
});

describe("FEAT-21 trash rows", () => {
  it("says what it is, where it was and how much went with it", () => {
    expect(trashDetail({ kind: "task", project_title: "Garden", count: null })).toBe("Task · Garden");
    expect(trashDetail({ kind: "task", project_title: null, count: null })).toBe("Task");
    expect(trashDetail({ kind: "series", project_title: "Garden", count: 1 })).toBe("Repeating task · Garden · 1 copy");
    expect(trashDetail({ kind: "project", project_title: null, count: 4 })).toBe("Project · 4 tasks");
  });

  it("counts the days left and says when it was deleted", () => {
    const now = new Date("2026-12-24T04:00:00.000Z");
    expect(daysLeft("2027-01-23T03:00:00.000Z", now)).toBe(29);
    expect(daysLeft("2026-12-24T10:00:00.000Z", now)).toBe(0);
    expect(daysLeft("2026-12-20T10:00:00.000Z", now)).toBe(0);
    expect(
      trashWhen({ trashedAt: "2026-12-24T03:00:00.000Z", purgeAt: "2027-01-23T03:00:00.000Z" }, now, "Asia/Manila")
    ).toBe("Deleted Thu 24 Dec · Goes for good in 29 days");
    expect(trashWhen({ trashedAt: "2026-11-24T03:00:00.000Z", purgeAt: "2026-12-24T10:00:00.000Z" }, now, "Asia/Manila")).toBe(
      "Deleted Tue 24 Nov · Goes for good today"
    );
  });
});
