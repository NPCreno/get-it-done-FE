import type { CSSProperties } from "react";
import type { Background, Upload } from "@/app/contracts/bulletin";

/** FEAT-16 backgrounds: theme washes and patterns drawn from the theme's own tokens, so every theme fits. */
export const THEME_LABELS = { wash: "Wash", warm: "Warm", cool: "Cool", deep: "Deep" } as const;
export const PATTERN_LABELS = { dots: "Dots", grid: "Grid", lines: "Lines", confetti: "Confetti" } as const;

const mix = (v: string, pct: number) => `color-mix(in srgb, var(${v}) ${pct}%, transparent)`;

const THEMES: Record<string, CSSProperties> = {
  wash: { backgroundImage: `linear-gradient(180deg, var(--acc-wash), transparent 70%)` },
  warm: { backgroundImage: `linear-gradient(135deg, ${mix("--chart-3", 22)}, ${mix("--chart-1", 14)})` },
  cool: { backgroundImage: `linear-gradient(135deg, ${mix("--chart-2", 22)}, ${mix("--chart-4", 14)})` },
  deep: { backgroundImage: `linear-gradient(180deg, ${mix("--acc", 30)}, ${mix("--acc", 12)})` },
};

const PATTERNS: Record<string, CSSProperties> = {
  dots: { backgroundImage: `radial-gradient(${mix("--border-strong", 90)} 1.5px, transparent 1.6px)`, backgroundSize: "20px 20px" },
  grid: {
    backgroundImage: `linear-gradient(${mix("--border", 90)} 1px, transparent 1px), linear-gradient(90deg, ${mix("--border", 90)} 1px, transparent 1px)`,
    backgroundSize: "40px 40px",
  },
  lines: { backgroundImage: `repeating-linear-gradient(45deg, ${mix("--border", 80)} 0 1px, transparent 1px 14px)` },
  confetti: {
    backgroundImage: [
      `radial-gradient(${mix("--chart-1", 70)} 2px, transparent 2.5px)`,
      `radial-gradient(${mix("--chart-2", 70)} 2px, transparent 2.5px)`,
      `radial-gradient(${mix("--chart-3", 70)} 2px, transparent 2.5px)`,
    ].join(", "),
    backgroundSize: "56px 56px, 72px 72px, 44px 44px",
    backgroundPosition: "0 0, 20px 30px, 34px 12px",
  },
};

/** Inline style for a background, or null for the plain page (or an image that is gone). */
export function backgroundStyle(bg: Background | null, uploads: readonly Upload[] | undefined): CSSProperties | null {
  if (!bg) return null;
  if (bg.kind === "theme") return THEMES[bg.value] ?? null;
  if (bg.kind === "pattern") return PATTERNS[bg.value] ?? null;
  const u = uploads?.find((x) => x.id === bg.value && x.kind === "background");
  return u ? { backgroundImage: `url("${encodeURI(u.url)}")`, backgroundSize: "cover", backgroundPosition: "center" } : null;
}

/** The soften veil over an image (the page colour at 45%). */
export const SOFTEN_STYLE: CSSProperties = { backgroundColor: "color-mix(in srgb, var(--background) 45%, transparent)" };
