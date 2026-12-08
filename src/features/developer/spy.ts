/**
 * Pure helpers for the client islands (HC-Spec §4–5), tested without a DOM.
 */

export type SpySection = { spy: string; top: number };

/**
 * The pill to mark: the section whose top has passed `threshold` most recently (the greatest top at or above it;
 * on a tie, the first in source order, so Work beats Experience in their shared row). At the bottom of the page
 * the last section wins, so Contact can be marked even though it never reaches the top. Before any section
 * passes the threshold, the first one.
 */
export function pickActive(sections: SpySection[], threshold: number, atBottom: boolean): string | undefined {
  if (sections.length === 0) return undefined;
  if (atBottom) return sections[sections.length - 1].spy;
  let best: SpySection | undefined;
  for (const s of sections) {
    if (s.top <= threshold && (best === undefined || s.top > best.top)) best = s;
  }
  return (best ?? sections[0]).spy;
}

/**
 * Copy email (HC-Spec §5): write to the clipboard; if that isn't possible or fails, open `mailto:` instead.
 * Resolves to what happened, so the button can announce "Email copied" only when it really copied.
 */
export async function copyEmail(
  email: string,
  writeText: ((text: string) => Promise<void>) | undefined,
  openMailto: (href: string) => void
): Promise<"copied" | "mailto"> {
  try {
    if (!writeText) throw new Error("no clipboard");
    await writeText(email);
    return "copied";
  } catch {
    openMailto(`mailto:${email}`);
    return "mailto";
  }
}
