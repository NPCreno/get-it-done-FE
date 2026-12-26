import { describe, expect, it } from "vitest";
import contract from "../api-contract.json";
import {
  BACKGROUND_KINDS,
  BACKGROUND_PATTERNS,
  BACKGROUND_THEMES,
  BULLETIN_GRID,
  BULLETIN_MESSAGES,
  LayoutSchema,
  MAX_STICKERS,
  MAX_WIDGETS,
  NOTE_MAX,
  PHONE_SIZES,
  REPEATABLE_WIDGETS,
  STICKER_LIMITS,
  TEXT_ALIGNS,
  TEXT_COLORS,
  TEXT_STYLES,
  UPLOAD_HOST_SUFFIX,
  UPLOAD_KINDS,
  UPLOAD_LIMITS,
  UPLOAD_PATH_PREFIX,
  UPLOAD_SWEEP,
  UploadSchema,
  WIDGET_SIZES,
  WIDGET_TYPES,
} from "../bulletin";

const B = contract.bulletin;
const keys = (s: { shape: object }) => Object.keys(s.shape).sort();

describe("bulletin contract (FEAT-16)", () => {
  it("constants match the backend contract", () => {
    expect(BULLETIN_GRID).toEqual(B.grid);
    expect([...WIDGET_TYPES]).toEqual(B.widgetTypes);
    expect(JSON.parse(JSON.stringify(WIDGET_SIZES))).toEqual(B.widgets);
    expect([...REPEATABLE_WIDGETS]).toEqual(B.repeatable);
    expect(MAX_WIDGETS).toBe(B.maxWidgets);
    expect(NOTE_MAX).toBe(B.noteMax);
    expect([...TEXT_STYLES]).toEqual(B.textStyles);
    expect([...TEXT_ALIGNS]).toEqual(B.textAligns);
    expect([...TEXT_COLORS]).toEqual(B.textColors);
    expect([...PHONE_SIZES]).toEqual(B.phoneSizes);
    expect([...BACKGROUND_KINDS]).toEqual(B.backgroundKinds);
    expect([...BACKGROUND_THEMES]).toEqual(B.backgroundThemes);
    expect([...BACKGROUND_PATTERNS]).toEqual(B.backgroundPatterns);
    expect(STICKER_LIMITS).toEqual(B.sticker);
    expect(MAX_STICKERS).toBe(B.maxStickers);
    expect([...UPLOAD_KINDS]).toEqual(B.uploadKinds);
    expect(JSON.parse(JSON.stringify(UPLOAD_LIMITS))).toEqual(B.uploadLimits);
    expect(UPLOAD_HOST_SUFFIX).toBe(B.uploadHostSuffix);
    expect(UPLOAD_PATH_PREFIX).toBe(B.uploadPathPrefix);
    expect(UPLOAD_SWEEP).toEqual(B.uploadSweep);
    expect(BULLETIN_MESSAGES.stale).toBe(B.messages.stale);
    expect(BULLETIN_MESSAGES.uploadLimit).toBe(B.messages.uploadLimit);
  });

  it("schemas carry the contract fields", () => {
    expect(keys(LayoutSchema)).toEqual([...B.fields.layout].sort());
    expect(keys(UploadSchema)).toEqual([...B.fields.upload].sort());
    const config = LayoutSchema.shape.wide.element.shape.config;
    expect(Object.keys(config.shape).filter((k) => k !== "projectId").sort()).toEqual([...B.fields.textConfig].sort());
  });

  it("the default layout parses", () => {
    const wide = B.defaultWide.map((w) => ({ ...w, config: {} }));
    expect(LayoutSchema.safeParse({ wide, phone: [], background: null, stickers: [], version: 0 }).success).toBe(true);
  });
});
