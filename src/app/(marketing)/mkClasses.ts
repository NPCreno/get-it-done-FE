/**
 * RD-6 (plan 58 §2–3): board 21's classes as Tailwind strings. Kept under src/app so Tailwind's scan sees them.
 * Colours are Field notes role tokens (the wrapper sets `data-theme="field"`) or the `--mk-*` tokens in
 * marketing.css. Breakpoint: board 21's 768 container query is `md:` (the page is the viewport).
 */

const FOCUS = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export const MK = {
  /** The wrapper: `.frame` (font 500 16px/25px Manrope, surface, ink). */
  root: "mk-root flex min-h-screen flex-col bg-surface font-body text-[16px] font-medium leading-[25px] text-primary",
  focus: FOCUS,
  wrap: "mx-auto w-full max-w-[1180px] px-4 md:px-12",
  disp: "font-head text-[46px] font-normal leading-[46px] tracking-[-.015em] md:text-[96px] md:leading-[90px]",
  ttl: "font-head text-[34px] font-normal leading-[36px] tracking-[-.01em] md:text-[54px] md:leading-[56px]",
  /** `.disp em, .ttl em`: italic in the accent text colour. */
  em: "italic text-accent-text",
  over: "font-body text-[13px] font-extrabold uppercase leading-[18px] tracking-[.06em] text-accent-text",
  mut: "text-secondary",
  lede: "max-w-[52ch] text-[18px] leading-[28px] text-secondary",
  note: "text-[14px] leading-[21px] text-secondary",
  icon: "h-5 w-5 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2]",

  btn: `inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full border-[1.5px] px-5 font-body text-[15px] font-extrabold leading-none no-underline ${FOCUS}`,
  btnP: "border-transparent bg-accent-fill text-on-accent hover:bg-accent-fill-hover",
  btnS: "border-border-strong bg-surface-raised text-primary hover:bg-surface-sunken",
  btnLg: "min-h-[54px] px-7 text-[16px] leading-none",
  /** `.ctas`: stacked and full width under 768, inline and centred from 768. */
  ctas: "flex w-full flex-col gap-2.5 md:w-auto md:flex-row md:justify-center [&>a]:w-full md:[&>a]:w-auto",

  logo: `inline-flex min-h-11 items-center gap-2.5 whitespace-nowrap font-manrope text-[18px] font-extrabold leading-none tracking-[-.03em] text-primary no-underline ${FOCUS}`,
  logoTile: "grid h-[30px] w-[30px] flex-none place-items-center rounded-[10px] bg-accent-fill text-on-accent",

  sect: "py-16 md:py-28",
  split: "grid items-center gap-7 md:grid-cols-2 md:gap-20",
  copy: "flex max-w-[50ch] flex-col gap-3.5",
  card: "flex flex-col gap-3.5 rounded-3xl border border-border bg-surface-raised p-[22px]",
  /** `.pv-n`: the big serif number with its small label. */
  bigN: "font-head text-[64px] font-normal leading-none tracking-[-.03em]",
  bigNSmall: "ml-1.5 font-body text-[15px] font-bold leading-none tracking-normal text-secondary",
  sunbox: "flex items-center gap-3 rounded-2xl bg-[color:var(--mk-sun)] px-3.5 py-3 font-semibold text-[color:var(--mk-sun-ink)]",
} as const;
