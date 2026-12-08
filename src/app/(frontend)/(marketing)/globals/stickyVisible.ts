/**
 * Board 13's sticky CTA bar rule: it appears once the hero's CTAs have scrolled away and hides while the
 * final CTA (the ctaBand) is on screen, so the two buttons never show twice on one screen.
 */
export function stickyVisible({ heroCtasVisible, ctaBandVisible }: { heroCtasVisible: boolean; ctaBandVisible: boolean }): boolean {
  return !heroCtasVisible && !ctaBandVisible;
}

/** The only page with a hero (and so the only one with the bar and its bottom padding). */
export function hasStickyBar(pathname: string | null): boolean {
  return pathname === "/";
}
