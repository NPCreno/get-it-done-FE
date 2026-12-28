import Link from "next/link";
import { cn } from "@/lib/utils";
import { footer as codeFooter, type FooterContent } from "../home.content";
import { MK } from "../mkClasses";
import { LogoMark } from "../parts";
import { LEGAL_COLUMN } from "../_legal/legal.content";

/**
 * Global `footer`, minimal (plan 58 §0.2): the brand and the Product column on board 21's grid
 * (`2fr 1fr 1fr 1fr` from 768). Company renders nothing until real pages exist (plan 54 §0.3). LEGAL-01: the Legal
 * column (Privacy, Terms) comes from code after the global's columns, so it shows whatever the CMS `footer` holds;
 * a global that already has a "Legal" column keeps its own.
 * Links are 40 px rows, as drawn, with a 44 px hit area. CMS-01: the layout passes the `footer` global.
 */
/** The footer's columns plus LEGAL-01's Legal column, unless one is already called "Legal". */
export function withLegalColumn(columns: FooterContent["columns"]): FooterContent["columns"] {
  return columns.some((c) => c.heading.trim().toLowerCase() === "legal") ? columns : [...columns, LEGAL_COLUMN];
}

export function MarketingFooter({ year = new Date().getFullYear(), footer = codeFooter }: { year?: number; footer?: FooterContent }) {
  return (
    <footer className={MK.wrap}>
      <div className="mt-14 grid grid-cols-2 gap-6 border-t border-border pb-8 pt-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="col-span-full md:col-span-1">
          <span className={cn(MK.logo, "min-h-11")}>
            <LogoMark />
          </span>
          <p className="mt-2 text-[14px] text-secondary">{footer.tagline}</p>
        </div>
        {withLegalColumn(footer.columns).map((col) => (
          <div key={col.heading}>
            <h2 className="mb-1.5 text-[13px] font-extrabold leading-[18px] text-secondary">{col.heading}</h2>
            <ul>
              {col.links.map((link) => (
                <li key={link.url}>
                  <Link
                    href={link.url}
                    className={cn(
                      "relative flex min-h-10 items-center text-[15px] text-primary no-underline before:absolute before:inset-x-0 before:-inset-y-0.5 before:content-['']",
                      MK.focus
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="pb-7 text-[13px] text-secondary">
        © {year} {footer.company}
      </p>
    </footer>
  );
}
