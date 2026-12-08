import type { AnchorHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode } from "react";
import type { Tone } from "../../types";

/** Joins class names, skipping empty ones. */
export const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

/** The 12-column grid (6 from 760 to 1023px, one column below). Children are `Tile`s in source order. */
export function BentoGrid({ children, variant = "profile", className = "" }: { children: ReactNode; variant?: "profile" | "case"; className?: string }) {
  return <div className={cx("b-grid", `b-grid--${variant}`, className)}>{children}</div>;
}

type Span = { lg: number; md: number };

type TileOwnProps = {
  span: Span;
  /** Desktop row span, default 1. */
  rows?: number;
  tone?: Tone;
  /** Position in the grid, for the load fade (40ms apart). */
  index: number;
  className?: string;
  children: ReactNode;
};

type TileProps =
  | (TileOwnProps & { as?: "section" | "header" | "div" } & Omit<HTMLAttributes<HTMLElement>, "className" | "children">)
  | (TileOwnProps & { as: "a"; href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children">);

/** One tile. A tile that links is one `<a>` (never a clickable div), and only a linked tile lifts on hover. */
export function Tile(props: TileProps) {
  const { span, rows = 1, tone = "white", index, className = "", children, as = "section", ...rest } = props;
  const style = { "--b-lg": span.lg, "--b-md": span.md, "--b-rows": rows, "--b-i": index } as CSSProperties;
  const cls = cx("b-tile", `b-tone-${tone}`, as === "a" && "b-tile-link", className);
  if (as === "a") return <a {...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)} className={cls} style={style}>{children}</a>;
  const Tag = as;
  return (
    <Tag {...(rest as HTMLAttributes<HTMLElement>)} className={cls} style={style}>
      {children}
    </Tag>
  );
}

/**
 * Plan 60 review decision 2: the mobile board's shorter text. Both are rendered and CSS shows one at 760px
 * (`display: none`, so a screen reader reads only one). No `short` = the long text at every width.
 */
export function Short({ long, short }: { long: ReactNode; short?: ReactNode }) {
  if (short === undefined || short === long) return <>{long}</>;
  return (
    <>
      <span className="b-wide-only">{long}</span>
      <span className="b-narrow-only">{short}</span>
    </>
  );
}
