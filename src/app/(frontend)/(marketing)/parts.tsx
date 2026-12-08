import Link from "next/link";
import type { ReactNode } from "react";
import type { Cta } from "./home.content";
import { cn } from "@/lib/utils";
import { MK } from "./mkClasses";

/** `text` with its accent word (`em`) in italics. The word must occur in the text; otherwise the text is plain. */
export function withEm(text: string, em: string | undefined, emClass: string = MK.em): ReactNode {
  const at = em ? text.indexOf(em) : -1;
  if (!em || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <em className={emClass}>{em}</em>
      {text.slice(at + em.length)}
    </>
  );
}

/** Board 21's icons (`.i`): 24-unit paths, 20 px, stroked in the current colour, decorative. */
const PATHS = {
  check: <path d="M20 6 9 17l-5-5" />,
  arrow: <path d="M5 12h14M12 5l7 7-7 7" />,
  menu: <path d="M4 7h16M4 17h16" />,
  award: (
    <>
      <circle cx="12" cy="8" r="6" />
      <path d="M15.48 12.89 17 22l-5-3-5 3 1.52-9.11" />
    </>
  ),
} as const;

export function Icon({ name, className = "", style }: { name: keyof typeof PATHS; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={cn(MK.icon, className)} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={style}>
      {PATHS[name]}
    </svg>
  );
}

/** A CTA as a plain link (board 13: "Server · plain links to /signup and /demo"). */
export function CtaLink({ cta, variant, large, arrow, className = "", onClick }: { cta: Cta; variant: "primary" | "secondary"; large?: boolean; arrow?: boolean; className?: string; onClick?: () => void }) {
  const cls = cn(MK.btn, variant === "primary" ? MK.btnP : MK.btnS, large && MK.btnLg, className);
  return (
    <Link href={cta.url} className={cls} onClick={onClick}>
      {cta.label}
      {arrow ? <Icon name="arrow" /> : null}
    </Link>
  );
}

/** Board 21's logo: the 30 px tile with a check and "get it done". The accessible name is always "Get It Done". */
export function LogoMark() {
  return (
    <>
      <span className={MK.logoTile}>
        <Icon name="check" style={{ strokeWidth: 2.5 }} />
      </span>
      <span className="sr-only">Get It Done</span>
      <span aria-hidden="true">get it done</span>
    </>
  );
}
