import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { LAYER } from "../layers";
import { TOAST_REGION_CLASSES } from "../toast";
import { MENU_CONTENT_CLASSES } from "../menu";
import { FIELD_MENU } from "@/app/components/fields/fieldRules";

/**
 * ARCH-03 grep gate: everything that floats over a page takes its level from `LAYER` (ui/layers.ts), so a
 * toast, menu or confirm is never drawn behind the dialog that opened it. No file under src/app may write a
 * raw `z-50` or a `z-[N]` of 50 or more, except the ones in EXEMPT.
 */
const APP = join(process.cwd(), "src/app");

const EXEMPT: Record<string, string> = {
  "components/ui/layers.ts": "the scale itself",
  // The board is `isolate`: its widgets' and stickers' z-indexes stay inside it, below every dialog.
  "components/bulletin/BulletinBoard.tsx": "inside the Bulletin board's own stacking context",
};

function appFiles(dir = APP): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return e.name === "__tests__" || e.name === "__fixtures__" ? [] : appFiles(join(dir, e.name));
    return /\.tsx?$/.test(e.name) ? [relative(APP, join(dir, e.name)).split(sep).join("/")] : [];
  });
}

/** `z-50`…`z-90`, or an arbitrary `z-[N]` with N ≥ 50. */
function rawLayers(text: string): string[] {
  const hits = text.match(/\bz-(?:[5-9]0\b|\[\d+\])/g) ?? [];
  return hits.filter((h) => !h.startsWith("z-[") || Number(h.slice(3, -1)) >= 50);
}

describe("ARCH-03 shared layers", () => {
  it("orders dialog < panel < confirm < popover < toast", () => {
    const n = (c: string) => Number(c.replace(/^z-\[?(\d+)\]?$/, "$1"));
    const order = [LAYER.dialog, LAYER.panel, LAYER.confirm, LAYER.popover, LAYER.toast].map(n);
    expect(order.every((v, i) => i === 0 || v > order[i - 1])).toBe(true);
  });

  it("the toast, menus and field menus use the scale", () => {
    expect(TOAST_REGION_CLASSES).toContain(LAYER.toast);
    expect(MENU_CONTENT_CLASSES).toContain(LAYER.popover);
    expect(FIELD_MENU).toContain(LAYER.popover);
  });

  it("no file under src/app writes its own overlay z-index", () => {
    const offenders = appFiles()
      .filter((rel) => !(rel in EXEMPT))
      .flatMap((rel) => rawLayers(readFileSync(join(APP, rel), "utf8")).map((hit) => `${rel}: ${hit}`));
    expect(offenders).toEqual([]);
  });

  it("the Pomodoro switch confirm is the kit ConfirmDialog", () => {
    const s = readFileSync(join(APP, "components/modals/pomodoro.tsx"), "utf8");
    expect(s).toContain("<ConfirmDialog");
    expect(s).not.toContain("./confirmation");
  });
});
