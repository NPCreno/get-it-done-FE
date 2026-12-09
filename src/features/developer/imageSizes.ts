/**
 * DEV-03 (plan 67 §3): how the portfolio shots are served. The files are HD (desktop 2880 × 1800, phones 1170 or
 * 1080 wide), so `next/image` resizes from them at quality 90 (listed in `next.config.mjs` `images.qualities`),
 * and each `sizes` is the real CSS width the image is drawn at in `bento.css`, measured at 375–1920 px.
 */
export const SHOT_QUALITY = 90;

/** Phone widths in CSS px (`.b-phone--tile`, `.b-phone--case` in bento.css). */
export const PHONE_CSS_WIDTH = { tile: 86, tileNarrow: 76, case: 240 } as const;

export const SHOT_SIZES = {
  /** The profile tile's 16:10 screen: one column under 760, the project tile's media column above. */
  screen: "(min-width: 1390px) 400px, (min-width: 1024px) calc(31vw - 29px), (min-width: 760px) calc(46vw - 24px), calc(100vw - 48px)",
  /** A case-study gallery screen: two columns from 760 inside the 1280 px page, one below. */
  figure: "(min-width: 1390px) 600px, (min-width: 760px) calc(46vw - 39px), calc(100vw - 64px)",
  phoneTile: `(min-width: 760px) ${PHONE_CSS_WIDTH.tile}px, ${PHONE_CSS_WIDTH.tileNarrow}px`,
  phoneCase: `${PHONE_CSS_WIDTH.case}px`,
} as const;
