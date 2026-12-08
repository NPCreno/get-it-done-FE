import type { Field, TextField, Validate } from "payload";

/** Shared field builders for the CMS-01 content model. Names match today's TypeScript types (plan 62 §2). */

export const text = (name: string, required = true, extra: Partial<TextField> = {}): Field =>
  ({ name, type: "text", required, ...extra }) as Field;

export const textarea = (name: string, required = true): Field => ({ name, type: "textarea", required });

export const cta = (name: string, required = true): Field => ({
  name,
  type: "group",
  fields: [text("label", required), text("url", required, { validate: validUrl as Validate })],
});

/** A list of strings, stored as rows of `{ value }` (Payload arrays hold objects). */
export const stringList = (name: string, required = false): Field => ({
  name,
  type: "array",
  required,
  fields: [text("value")],
});

export const order = (): Field => ({ name: "order", type: "number", required: true, defaultValue: 0 });

/** How many times `needle` occurs in `hay`. */
export function occurrences(hay: string, needle: string): number {
  if (!needle) return 0;
  let n = 0;
  for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + needle.length)) n++;
  return n;
}

/** RD-6's rule: a heading's accent word occurs in the heading exactly once. */
export function headingEmError(heading: unknown, headingEm: unknown): string | null {
  if (typeof heading !== "string" || typeof headingEm !== "string" || !headingEm) return "The accent word is required.";
  return occurrences(heading, headingEm) === 1 ? null : "The accent word must occur in the heading exactly once.";
}

const validHeadingEm: Validate = (value, { siblingData }) => {
  const error = headingEmError((siblingData as { heading?: unknown })?.heading, value);
  return error ?? true;
};

/** `heading` plus its accent word, validated together. */
export const heading = (): Field[] => [text("heading"), text("headingEm", true, { validate: validHeadingEm })];

/** A site path (`/signup`, `/#f`) or an http(s) URL. Nothing else: no `javascript:`, no protocol-relative `//`. */
export function isSafeUrl(value: unknown): boolean {
  if (typeof value !== "string" || !value) return false;
  if (value.startsWith("/")) return !value.startsWith("//") && !value.includes("\\");
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** A custom `validate` replaces Payload's own, so it checks `required` too. */
export const validUrl: Validate = (value, { required }) => {
  if (value === undefined || value === null || value === "") return required ? "This field is required." : true;
  return isSafeUrl(value) ? true : "Use a path starting with / or an http(s) URL.";
};

/** A link row: label and a safe URL. */
export const linkFields = (): Field[] => [text("label"), text("url", true, { validate: validUrl as Validate })];
