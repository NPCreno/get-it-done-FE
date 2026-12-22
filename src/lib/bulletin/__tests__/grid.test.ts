import { describe, expect, it } from "vitest";
import { clampRect, freeSpot, overlaps, placeWidget, pxToCells, rectToPx, viewRows } from "../grid";
import { addWidget, canAdd, completePhone, defaultLayout, movePhone, removeWidget, wideProblem } from "../layout";
import { addSticker, clampSticker, duplicateSticker, layers, resizeSticker, sendToEnd, shiftLayer } from "../stickers";
import type { Sticker, Widget } from "@/app/contracts/bulletin";

const w = (id: string, type: Widget["type"], x: number, y: number, ww: number, h: number): Widget => ({
  id,
  type,
  x,
  y,
  w: ww,
  h,
  config: {},
});

describe("grid", () => {
  it("clamps size and position to the type and the board", () => {
    expect(clampRect("streak", { x: 11, y: 39, w: 9, h: 9 })).toEqual({ x: 6, y: 36, w: 6, h: 4 });
    expect(clampRect("text", { x: 0, y: 0, w: 1, h: 1 })).toEqual({ x: 0, y: 0, w: 2, h: 1 });
    expect(clampRect("note", { x: -3, y: -1, w: 1, h: 1 })).toEqual({ x: 0, y: 0, w: 2, h: 2 });
  });

  it("pushes what it lands on down, and keeps untouched widgets in place", () => {
    const items = [w("a", "note", 0, 0, 3, 2), w("b", "note", 0, 2, 3, 2), w("c", "note", 6, 0, 3, 2)];
    const next = placeWidget(items, "c", { x: 0, y: 1, w: 3, h: 2 });
    expect(next).not.toBeNull();
    const byId = Object.fromEntries(next!.map((i) => [i.id, i]));
    expect(byId.c).toMatchObject({ x: 0, y: 1 });
    expect(byId.a).toMatchObject({ x: 0, y: 3 });
    expect(byId.b).toMatchObject({ x: 0, y: 5 });
    expect(wideProblem(next!)).toBeNull();
    expect(next!.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });

  it("refuses a move that pushes a widget past row 40", () => {
    const items = [w("a", "note", 0, 37, 3, 2), w("b", "note", 0, 0, 3, 2)];
    expect(placeWidget(items, "b", { x: 0, y: 37, w: 3, h: 2 })).toBeNull();
  });

  it("finds a free spot and maps px to cells", () => {
    expect(freeSpot([w("a", "wins", 0, 0, 12, 2)], 3, 2)).toEqual({ x: 0, y: 2 });
    const px = rectToPx({ x: 1, y: 1, w: 2, h: 2 }, 1040);
    // FEAT-16g: 10 px gaps
    expect(px.left).toBeCloseTo(87.5, 1);
    expect(px.width).toBeCloseTo(165, 1);
    expect(px).toMatchObject({ top: 90, height: 170 });
    expect(pxToCells(91, 99, 1040)).toEqual({ dx: 1, dy: 1 });
    expect(overlaps({ x: 0, y: 0, w: 2, h: 2 }, { x: 2, y: 0, w: 2, h: 2 })).toBe(false);
    expect(viewRows([w("a", "note", 0, 4, 3, 2)], false)).toBe(8);
    expect(viewRows([], true)).toBe(40);
  });
});

describe("layout", () => {
  it("default layout is valid and the phone list follows reading order", () => {
    const d = defaultLayout();
    expect(wideProblem(d.wide)).toBeNull();
    expect(d.phone.map((p) => p.id)).toEqual(["wins", "taskBoard", "trend", "streak", "focus", "month", "note", "distribution"]);
    expect(d.phone.find((p) => p.id === "streak")?.size).toBe("half");
  });

  it("adds and removes widgets, one per single type and one board per project", () => {
    const d = defaultLayout();
    expect(canAdd(d.wide, "trend")).toBe(false);
    const withNote = addWidget(d, "note", {}, () => 0.5)!;
    expect(withNote.wide).toHaveLength(9);
    expect(withNote.phone).toHaveLength(9);
    expect(wideProblem(withNote.wide)).toBeNull();
    const withBoard = addWidget(withNote, "board", { projectId: "p1" }, () => 0.25)!;
    expect(canAdd(withBoard.wide, "board", "p1")).toBe(false);
    expect(canAdd(withBoard.wide, "board", "p2")).toBe(true);
    const back = removeWidget(withBoard, withBoard.wide[9].id);
    expect(back.wide).toHaveLength(9);
    expect(back.phone).toHaveLength(9);
  });

  it("completes and reorders the phone list", () => {
    const d = defaultLayout();
    expect(completePhone(d.wide, [{ id: "note", size: "full", hidden: true }, { id: "gone", size: "half", hidden: false }])[0]).toEqual({
      id: "note",
      size: "full",
      hidden: true,
    });
    expect(movePhone(d.phone, "taskBoard", -1).map((p) => p.id).slice(0, 2)).toEqual(["taskBoard", "wins"]);
    expect(movePhone(d.phone, "wins", -1)).toEqual(d.phone);
  });
});

describe("stickers", () => {
  const s = (id: string, z: number): Sticker => ({ id, uploadId: "u", x: 0, y: 0, size: 96, rotate: 0, z });

  it("lists layers front to back with the widgets as one entry", () => {
    const l = layers([s("a", -1), s("b", 2), s("c", 1)]);
    expect(l.map((e) => (e.kind === "widgets" ? "W" : e.sticker.id))).toEqual(["b", "c", "W", "a"]);
  });

  it("moves a sticker one layer, past the widgets too", () => {
    const next = shiftLayer([s("a", 1), s("b", 2)], "a", -1);
    expect(next.find((x) => x.id === "a")?.z).toBe(-1);
    expect(next.find((x) => x.id === "b")?.z).toBe(1);
    const fwd = shiftLayer([s("a", 1), s("b", 2)], "a", 1);
    expect(fwd.find((x) => x.id === "a")?.z).toBe(2);
    expect(fwd.find((x) => x.id === "b")?.z).toBe(1);
  });

  it("sends a sticker to the very front or back (FEAT-16g)", () => {
    const st = [s("a", -1), s("b", 2), s("c", 1)];
    const order = (x: Sticker[]) => layers(x).map((e) => (e.kind === "widgets" ? "W" : e.sticker.id));
    expect(order(sendToEnd(st, "a", "front"))).toEqual(["a", "b", "c", "W"]);
    expect(order(sendToEnd(st, "b", "back"))).toEqual(["c", "W", "a", "b"]);
  });

  it("duplicates a sticker in front, offset 16 px, and stops at 10 (FEAT-16g)", () => {
    const next = duplicateSticker([s("a", -1), s("b", 2)], "a", () => 0.5);
    expect(next).toHaveLength(3);
    expect(next?.[2]).toMatchObject({ x: 16, y: 16, z: 3, uploadId: "u" });
    const ten = Array.from({ length: 10 }, (_, i) => s(`s${i}`, i + 1));
    expect(duplicateSticker(ten, "s0")).toBeNull();
  });

  it("clamps size, rotation and position, and stops at 10", () => {
    // FEAT-16h: up to 40 px past any edge.
    expect(clampSticker({ ...s("a", 1), size: 500, rotate: 270, x: 2000, y: -5 })).toMatchObject({
      size: 240,
      rotate: -90,
      x: 840,
      y: -5,
    });
    expect(clampSticker({ ...s("a", 1), x: -100, y: -100 })).toMatchObject({ x: -40, y: -40 });
    const ten = Array.from({ length: 10 }, (_, i) => s(`s${i}`, i + 1));
    expect(addSticker(ten, "u", { x: 0, y: 0 })).toBeNull();
    expect(addSticker([], "u", { x: 10, y: 10 })?.[0]).toMatchObject({ z: 1, size: 96, uploadId: "u" });
  });

  it("resizes around the centre, inside the size limits (FEAT-16h)", () => {
    const a = { ...s("a", 1), x: 200, y: 200, size: 100 };
    expect(resizeSticker(a, 140)).toMatchObject({ size: 140, x: 180, y: 180 });
    expect(resizeSticker(a, 10)).toMatchObject({ size: 48, x: 226, y: 226 });
    expect(resizeSticker(a, 999).size).toBe(240);
    // At half scale x is on the design width: the centre stays put on screen.
    expect(resizeSticker(a, 140, 0.5)).toMatchObject({ size: 140, x: 160, y: 180 });
  });
});
