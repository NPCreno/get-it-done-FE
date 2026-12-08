import type { Footer as FooterDoc, Header as HeaderDoc, Home as HomeDoc } from "../../payload-types";
import type { Cta, HomeBlock } from "../../app/(frontend)/(marketing)/home.content";
import type { FooterContent, HeaderContent, HomeContent } from "../types";

/**
 * CMS-01 (plan 62 §3): Payload's homepage globals → the types the marketing components already read. Pure.
 * An unknown block type is dropped (one warning per call), so a newer CMS schema never breaks the page.
 */

type Nullable<T> = T | null | undefined;
type CtaDoc = Nullable<{ label?: Nullable<string>; url?: Nullable<string> }>;
type BlockDoc = NonNullable<HomeDoc["layout"]>[number];

const str = (v: Nullable<string>) => v ?? "";
const opt = (v: Nullable<string>) => (v ? v : undefined);
const toCta = (c: CtaDoc): Cta => ({ label: str(c?.label), url: str(c?.url) });
const rows = <T>(list: Nullable<T[]>): T[] => list ?? [];

export function toHomeBlock(b: BlockDoc): HomeBlock | null {
  switch (b.blockType) {
    case "hero":
      return {
        blockType: "hero",
        eyebrow: str(b.eyebrow),
        heading: str(b.heading),
        headingEm: str(b.headingEm),
        body: str(b.body),
        primaryCta: toCta(b.primaryCta),
        secondaryCta: toCta(b.secondaryCta),
        note: str(b.note),
        preview: "todaysWins",
      };
    case "featureSplit":
      return {
        blockType: "featureSplit",
        ...(opt(b.anchor) ? { anchor: b.anchor! } : {}),
        eyebrow: str(b.eyebrow),
        heading: str(b.heading),
        headingEm: str(b.headingEm),
        body: str(b.body),
        visual: "dayWrap",
        reverse: Boolean(b.reverse),
      };
    case "habitShowcase":
      return {
        blockType: "habitShowcase",
        eyebrow: str(b.eyebrow),
        heading: str(b.heading),
        headingEm: str(b.headingEm),
        body: str(b.body),
        visual: "monthCalendar",
        reverse: Boolean(b.reverse),
        stats: rows(b.stats).map((s) => ({ value: str(s.value), label: str(s.label) })),
      };
    case "featureIndex":
      return {
        blockType: "featureIndex",
        heading: str(b.heading),
        headingEm: str(b.headingEm),
        items: rows(b.items).map((i) => ({ title: str(i.title), body: str(i.body) })),
      };
    case "steps":
      return {
        blockType: "steps",
        ...(opt(b.anchor) ? { anchor: b.anchor! } : {}),
        heading: str(b.heading),
        headingEm: str(b.headingEm),
        items: rows(b.items).map((i) => ({ title: str(i.title), body: str(i.body) })),
      };
    case "ctaBand":
      return {
        blockType: "ctaBand",
        heading: str(b.heading),
        headingEm: str(b.headingEm),
        body: str(b.body),
        primaryCta: toCta(b.primaryCta),
        secondaryCta: toCta(b.secondaryCta),
      };
    default:
      return null;
  }
}

export function toHomeBlocks(layout: Nullable<BlockDoc[]>, warn: (msg: string) => void = defaultWarn): HomeBlock[] {
  const unknown: string[] = [];
  const blocks = rows(layout).flatMap((b) => {
    const mapped = toHomeBlock(b);
    if (!mapped) unknown.push(String((b as { blockType?: unknown }).blockType));
    return mapped ? [mapped] : [];
  });
  if (unknown.length) warn(`[cms] dropped unknown homepage block type(s): ${unknown.join(", ")}`);
  return blocks;
}

export function toHeader(doc: HeaderDoc): HeaderContent {
  return {
    nav: rows(doc.nav).map(toCta),
    primaryCta: toCta(doc.primaryCta),
    secondaryCta: toCta(doc.secondaryCta),
    menuNote: str(doc.menuNote),
  };
}

export function toFooter(doc: FooterDoc): FooterContent {
  return {
    tagline: str(doc.tagline),
    columns: rows(doc.columns).map((c) => ({ heading: str(c.heading), links: rows(c.links).map(toCta) })),
    company: str(doc.company),
  };
}

/** The three globals → `HomeContent`. `seo` is absent when the CMS has no title. */
export function toHomeContent(globals: { home: HomeDoc; header: HeaderDoc; footer: FooterDoc }, warn?: (msg: string) => void): HomeContent {
  const seoTitle = opt(globals.home.seo?.title);
  const seoDescription = opt(globals.home.seo?.description);
  return {
    blocks: toHomeBlocks(globals.home.layout, warn),
    header: toHeader(globals.header),
    footer: toFooter(globals.footer),
    ...(seoTitle || seoDescription ? { seo: { ...(seoTitle ? { title: seoTitle } : {}), ...(seoDescription ? { description: seoDescription } : {}) } } : {}),
  };
}

function defaultWarn(msg: string) {
  console.warn(msg);
}
