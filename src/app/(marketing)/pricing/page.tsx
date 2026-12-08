import type { Metadata } from "next";
import { MarketingHeader } from "../globals/MarketingHeader";
import { MK } from "../mkClasses";
import { CtaLink, Icon } from "../parts";
import { OG_IMAGE } from "../seo";
import { pricing } from "./pricing.content";

const TITLE = "Pricing: Get It Done";
const DESCRIPTION = "Get It Done is free. Every feature, no card, no trial.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/pricing" },
  openGraph: { type: "website", url: "/pricing", siteName: "Get It Done", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE.url] },
};

/** RD-6 (plan 58 §5): board 05's intro, one plan card and Questions, in Field notes, under the shared header. */
export default function PricingPage() {
  const { plan } = pricing;
  return (
    <>
      <MarketingHeader current="/pricing" />
      <main className={MK.wrap}>
        <section className="flex flex-col gap-4 pb-10 pt-12 md:pb-14 md:pt-20">
          <h1 className={MK.disp}>{pricing.title}</h1>
          <p className={MK.lede}>{pricing.lede}</p>
        </section>
        <section aria-label="Plans" className="pb-16">
          <article className="flex max-w-[560px] flex-col gap-5 rounded-3xl border border-border bg-surface-raised p-6">
            <div className="flex flex-col gap-2">
              <h2 className="font-body text-[20px] font-extrabold leading-[26px]">{plan.name}</h2>
              <p className={MK.bigN}>{plan.price}</p>
              <p className="text-[14px] leading-5 text-secondary">{plan.billing}</p>
            </div>
            <ul>
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2.5 border-t border-border py-2.5">
                  <Icon name="check" className="mt-0.5 text-accent-text" />
                  {f}
                </li>
              ))}
            </ul>
            <CtaLink cta={plan.primaryCta} variant="primary" large />
            <div className="flex flex-col gap-2">
              <CtaLink cta={plan.secondaryCta} variant="secondary" large />
              <p className={MK.note}>{plan.note}</p>
            </div>
          </article>
        </section>
        <section aria-labelledby="pricing-questions" className="grid gap-6 border-t border-border pb-[72px] pt-14 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-12">
          <h2 id="pricing-questions" className={MK.ttl}>
            {pricing.questionsTitle}
          </h2>
          <dl className="flex flex-col">
            {pricing.questions.map(({ q, a }) => (
              <div key={q}>
                <dt className="border-t border-border pt-4 font-body text-[16px] font-extrabold leading-[22px]">{q}</dt>
                <dd className="mb-4 mt-1.5 max-w-[62ch] text-secondary">{a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </>
  );
}
