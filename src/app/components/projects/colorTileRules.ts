import { PROJECT_COLORS } from "@/lib/projectColors";

/** The picked colour's name as listed, matched without case; null when none (or an unknown label) is saved. */
export function pickedColorName(label: string | null | undefined): string | null {
  const l = (label ?? "").trim().toLowerCase();
  if (!l) return null;
  return PROJECT_COLORS.find((c) => c.name.toLowerCase() === l)?.name ?? null;
}
