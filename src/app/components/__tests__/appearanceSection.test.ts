import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_THEMES } from "@/app/contracts/enums";
import { ENABLED_THEMES } from "@/lib/appearance";

/** RD-3c (plan 59, 2026-12-08): all three themes can be picked; "Coming soon" is gone. */
describe("Settings → Appearance (R4): every theme can be picked", () => {
  const src = readFileSync(join(process.cwd(), "src/app/components/settings/AppearanceSection.tsx"), "utf8");

  it("Classic, Calm and Field notes are all enabled", () => {
    expect([...ENABLED_THEMES]).toEqual([...APP_THEMES]);
  });

  it("one card per enabled theme, none disabled, no Coming soon label", () => {
    expect(src).toContain("{ENABLED_THEMES.map((t) => {");
    expect(src).not.toContain("Coming soon");
    expect(src).not.toMatch(/disabled=\{/);
    expect(src).not.toContain("aria-disabled");
  });

  it("picking a card saves through the one appearance mutation (optimistic, rollback, status line)", () => {
    expect(src).toContain("const { appearance, pick, status } = useSetAppearance();");
    expect(src).toContain("onChange={() => pick({ theme: t, mode: appearance.mode })}");
  });
});
