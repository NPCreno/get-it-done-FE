/**
 * R6 (board 18): the Today page's class strings. Every value is a `--dash-*` token (theme-tokens.css) or a role
 * token, so the three themes draw the board's own frames. Kept in one place because Tailwind scans `src/app` only.
 * Breakpoint: the board's container query is 900 px (`min-[900px]:`).
 */

/** `.card`: surface-raised, a 1 px line, the theme's card radius, Classic's faint shadow. */
export const DASH_CARD =
  "rounded-[var(--dash-r-card)] border border-solid border-th-edge bg-surface-raised [box-shadow:var(--dash-shadow-card)]";

/** `.ch`: a card heading. */
export const DASH_CH =
  "[font-family:var(--dash-f-card)] [font-weight:var(--dash-w-card)] [font-size:var(--dash-t-card)] leading-[1.25] [letter-spacing:var(--dash-ls-head)] text-th-ink-hd";

/** `.cs`: a card's caption line. */
export const DASH_CS = "text-xs leading-4 text-th-ink-sub";

/** `.sub`: the header subtitle and other secondary lines. */
export const DASH_SUB = "text-sm leading-5 text-th-ink-sub";

/** `.card.sm`: the analytics cards. */
export const DASH_SM = "flex flex-col gap-2.5 p-4";

/** `.btn`: the primary button (Classic: the amber gradient, dark grey text and its shadow). */
export const DASH_BTN = [
  "relative inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[var(--dash-r-ctl)] border-0 px-5",
  "[font-family:var(--dash-f-body)] text-[15px] font-bold leading-none",
  "bg-[image:var(--dash-btn)] text-on-accent [box-shadow:var(--dash-btn-shadow)]",
  "transition-[filter] duration-fast hover:brightness-95 [&_svg]:size-5 [&_svg]:shrink-0",
  "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
].join(" ");

/** A heat level's square (l0–l4). */
export const HEAT_CLASS = [
  "bg-dash-h0 text-dash-on-h0",
  "bg-dash-h1 text-dash-on-h",
  "bg-dash-h2 text-dash-on-h",
  "bg-dash-h3 text-dash-on-h3",
  "bg-dash-h4 text-dash-on-h4",
] as const;

/** Board 18 `.tr`: a task row (Classic: a 2 px priority edge; Calm and Field notes: a top rule, no edge). */
export const ROW_PRIORITY_EDGE: Record<string, string> = {
  Low: "border-l-dash-p-low-b",
  Medium: "border-l-dash-p-med-b",
  High: "border-l-dash-p-high-b",
};

/** Board 18 `.pr`: the priority pill. */
export const PILL_BASE =
  "shrink-0 rounded-[var(--dash-pill-r)] border border-solid px-[var(--dash-pill-px)] py-[var(--dash-pill-py)] text-[11px] leading-4 [font-weight:var(--dash-pill-w)]";
export const PILL_PRIORITY: Record<string, string> = {
  Low: "text-th-prio-low border-dash-p-low-b",
  Medium: "text-th-prio-med border-dash-p-med-b",
  High: "text-th-prio-high border-dash-pill-high-b bg-dash-pill-high-bg",
};
