import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { MarketingHeader } from "../globals/MarketingHeader";
import type { HeaderContent } from "../home.content";
import { MK } from "../mkClasses";
import { LEGAL_CONTACT, LEGAL_DRAFT, LEGAL_DRAFT_NOTE, LEGAL_UPDATED, type LegalDoc } from "./legal.content";

const LINK = cn("font-bold text-accent-text underline underline-offset-2", MK.focus);

/** The contact address inside a sentence, as a mailto link. */
export function withContactLink(text: string): ReactNode {
  const at = text.indexOf(LEGAL_CONTACT);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <a href={`mailto:${LEGAL_CONTACT}`} className={LINK}>
        {LEGAL_CONTACT}
      </a>
      {text.slice(at + LEGAL_CONTACT.length)}
    </>
  );
}

function Paras({ items }: { items?: string[] }) {
  return items?.map((p) => (
    <p key={p} className="max-w-[68ch]">
      {withContactLink(p)}
    </p>
  ));
}

/** LEGAL-01: `/privacy` and `/terms`, in Field notes under the shared header, one readable column. */
export function LegalView({ doc, header, draft = LEGAL_DRAFT }: { doc: LegalDoc; header?: HeaderContent; draft?: boolean }) {
  return (
    <>
      <MarketingHeader current={doc.path} header={header} />
      <main className={MK.wrap}>
        <section className="flex flex-col gap-4 pb-8 pt-12 md:pb-12 md:pt-20">
          <h1 className={MK.ttl}>{doc.title}</h1>
          <p className={MK.lede}>{doc.lede}</p>
          <p className={MK.note}>Last updated {LEGAL_UPDATED}</p>
          {draft ? (
            <p role="note" className={cn(MK.sunbox, "max-w-[68ch]")}>
              {LEGAL_DRAFT_NOTE}
            </p>
          ) : null}
        </section>
        <div className="flex flex-col pb-[72px]">
          {doc.sections.map((s) => (
            <section key={s.heading} className="flex flex-col gap-3 border-t border-border py-7">
              <h2 className="font-body text-[20px] font-extrabold leading-[26px]">{s.heading}</h2>
              <Paras items={s.paras} />
              {s.list ? (
                <ul className="flex max-w-[68ch] list-disc flex-col gap-2 pl-5 marker:text-secondary">
                  {s.list.map((li) => (
                    <li key={li}>{withContactLink(li)}</li>
                  ))}
                </ul>
              ) : null}
              <Paras items={s.after} />
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
