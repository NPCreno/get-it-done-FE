import { z } from "zod";

/**
 * FEAT-16 bulletin dashboard (BE `API_CONTRACT.bulletin`; checked against the vendored contract by
 * `__tests__/bulletinSchemas.test.ts`). One layout per account; the server checks every rule again.
 */
export const BULLETIN_GRID = { cols: 12, rowHeight: 80, gap: 10, maxRows: 40, width: 1040 } as const;

export const WIDGET_TYPES = [
  "taskBoard",
  "trend",
  "distribution",
  "streak",
  "month",
  "wins",
  "board",
  "focus",
  "note",
  "text",
] as const;
export type WidgetType = (typeof WIDGET_TYPES)[number];

type Cells = readonly [number, number];
export interface WidgetSizes {
  default: Cells;
  min: Cells;
  max: Cells;
}

/** [w, h] in cells. */
export const WIDGET_SIZES: Record<WidgetType, WidgetSizes> = {
  taskBoard: { default: [6, 4], min: [3, 4], max: [6, 8] },
  trend: { default: [6, 2], min: [6, 2], max: [8, 4] },
  distribution: { default: [3, 3], min: [3, 2], max: [4, 4] },
  streak: { default: [3, 4], min: [3, 4], max: [6, 4] },
  month: { default: [6, 4], min: [6, 4], max: [6, 5] },
  wins: { default: [12, 2], min: [8, 2], max: [12, 2] },
  board: { default: [3, 6], min: [3, 4], max: [4, 8] },
  focus: { default: [3, 2], min: [3, 2], max: [4, 3] },
  note: { default: [3, 2], min: [2, 2], max: [4, 4] },
  text: { default: [4, 1], min: [2, 1], max: [12, 4] },
};

/** Types that may appear more than once (board: one per project). */
export const REPEATABLE_WIDGETS: readonly WidgetType[] = ["board", "note", "text"];
export const MAX_WIDGETS = 30;
export const NOTE_MAX = 500;
/** FEAT-16g text widget: config {text, style, align, color, card}. */
export const TEXT_STYLES = ["heading", "quote", "label", "hand"] as const;
export const TEXT_ALIGNS = ["left", "center"] as const;
export const TEXT_COLORS = ["ink", "accent", "blue", "red"] as const;
export type TextStyle = (typeof TEXT_STYLES)[number];
export type TextAlign = (typeof TEXT_ALIGNS)[number];
export type TextColor = (typeof TEXT_COLORS)[number];
export const PHONE_SIZES = ["full", "half"] as const;
export const BACKGROUND_KINDS = ["theme", "pattern", "image"] as const;
export const BACKGROUND_THEMES = ["wash", "warm", "cool", "deep"] as const;
export const BACKGROUND_PATTERNS = ["dots", "grid", "lines", "confetti"] as const;
/** FEAT-16h `overhang`: a sticker may stick out past the board's edge by up to this many px. */
export const STICKER_LIMITS = { minSize: 48, maxSize: 240, rotateMax: 180, zMax: 50, overhang: 40 } as const;
export const MAX_STICKERS = 10;
export const UPLOAD_KINDS = ["sticker", "background"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];
export const UPLOAD_LIMITS: Record<UploadKind, { bytes: number; pixels: number; count: number; types: readonly string[] }> = {
  sticker: { bytes: 1048576, pixels: 2048, count: 10, types: ["image/png"] },
  background: { bytes: 5242880, pixels: 8192, count: 5, types: ["image/jpeg", "image/png"] },
};
export const UPLOAD_HOST_SUFFIX = ".public.blob.vercel-storage.com";
export const UPLOAD_PATH_PREFIX = "bulletin";
/** OPS-11: addresses per "which are still recorded" call, and how old a stray file must be before the sweep deletes it. */
export const UPLOAD_SWEEP = { referencedMax: 1000, graceHours: 24 } as const;
export const BULLETIN_MESSAGES = {
  stale: "Your layout changed somewhere else. Reload to see it.",
  uploadLimit: "You have reached the limit for this kind of image. Delete one first.",
} as const;

const id = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
const int = z.number().int();

export const WidgetSchema = z.object({
  id,
  type: z.enum(WIDGET_TYPES),
  x: int.min(0).max(BULLETIN_GRID.cols - 1),
  y: int.min(0).max(BULLETIN_GRID.maxRows - 1),
  w: int.min(1).max(BULLETIN_GRID.cols),
  h: int.min(1).max(BULLETIN_GRID.maxRows),
  config: z.object({
    projectId: z.string().optional(),
    text: z.string().max(NOTE_MAX).optional(),
    style: z.enum(TEXT_STYLES).optional(),
    align: z.enum(TEXT_ALIGNS).optional(),
    color: z.enum(TEXT_COLORS).optional(),
    card: z.boolean().optional(),
  }),
});
export type Widget = z.infer<typeof WidgetSchema>;

export const PhoneItemSchema = z.object({ id, size: z.enum(PHONE_SIZES), hidden: z.boolean() });
export type PhoneItem = z.infer<typeof PhoneItemSchema>;

export const BackgroundSchema = z.object({
  kind: z.enum(BACKGROUND_KINDS),
  value: z.string().max(100),
  soften: z.boolean(),
});
export type Background = z.infer<typeof BackgroundSchema>;

export const StickerSchema = z.object({
  id,
  uploadId: z.string().max(100),
  x: int.min(-STICKER_LIMITS.overhang),
  y: int.min(-STICKER_LIMITS.overhang),
  size: int.min(STICKER_LIMITS.minSize).max(STICKER_LIMITS.maxSize),
  rotate: int.min(-STICKER_LIMITS.rotateMax).max(STICKER_LIMITS.rotateMax),
  z: int.min(-STICKER_LIMITS.zMax).max(STICKER_LIMITS.zMax).refine((v) => v !== 0),
});
export type Sticker = z.infer<typeof StickerSchema>;

export const LayoutSchema = z.object({
  wide: z.array(WidgetSchema).max(MAX_WIDGETS),
  phone: z.array(PhoneItemSchema).max(MAX_WIDGETS),
  background: BackgroundSchema.nullable(),
  stickers: z.array(StickerSchema).max(MAX_STICKERS),
  version: int.min(0),
});
export type Layout = z.infer<typeof LayoutSchema>;

export const UploadSchema = z.object({
  id: z.string(),
  kind: z.enum(UPLOAD_KINDS),
  url: z.string(),
  bytes: int,
  width: int,
  height: int,
  createdAt: z.string(),
});
export type Upload = z.infer<typeof UploadSchema>;
export const UploadListSchema = z.array(UploadSchema);
export const DeletedUploadSchema = z.object({ url: z.string() });
