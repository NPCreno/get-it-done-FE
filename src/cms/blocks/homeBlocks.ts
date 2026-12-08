import type { Block, Field } from "payload";
import { cta, heading, text, textarea } from "../fields";

/**
 * CMS-01 (plan 62 §2): the homepage blocks, field for field the interfaces in `(marketing)/home.content.ts`.
 * The block slug is the `blockType`. Code-owned visuals stay code: `preview` and `visual` are selects with only
 * today's value.
 */

const codeVisual = (name: string, value: string): Field => ({
  name,
  type: "select",
  required: true,
  defaultValue: value,
  options: [{ label: value, value }],
  admin: { description: "Drawn in code; there is nothing to choose yet." },
});

const anchor = (): Field => text("anchor", false, { admin: { description: "The section's anchor, e.g. `f` for /#f." } });
const reverse = (): Field => ({ name: "reverse", type: "checkbox", defaultValue: false });
const items = (): Field => ({ name: "items", type: "array", required: true, minRows: 1, fields: [text("title"), textarea("body")] });

export const heroBlock: Block = {
  slug: "hero",
  interfaceName: "HeroBlockDoc",
  fields: [text("eyebrow"), ...heading(), textarea("body"), cta("primaryCta"), cta("secondaryCta"), textarea("note"), codeVisual("preview", "todaysWins")],
};

export const featureSplitBlock: Block = {
  slug: "featureSplit",
  interfaceName: "FeatureSplitBlockDoc",
  fields: [anchor(), text("eyebrow"), ...heading(), textarea("body"), codeVisual("visual", "dayWrap"), reverse()],
};

export const habitShowcaseBlock: Block = {
  slug: "habitShowcase",
  interfaceName: "HabitShowcaseBlockDoc",
  fields: [
    text("eyebrow"),
    ...heading(),
    textarea("body"),
    codeVisual("visual", "monthCalendar"),
    reverse(),
    { name: "stats", type: "array", required: true, fields: [text("value"), text("label")] },
  ],
};

export const featureIndexBlock: Block = {
  slug: "featureIndex",
  interfaceName: "FeatureIndexBlockDoc",
  fields: [...heading(), items()],
};

export const stepsBlock: Block = {
  slug: "steps",
  interfaceName: "StepsBlockDoc",
  fields: [anchor(), ...heading(), items()],
};

export const ctaBandBlock: Block = {
  slug: "ctaBand",
  interfaceName: "CtaBandBlockDoc",
  fields: [...heading(), textarea("body"), cta("primaryCta"), cta("secondaryCta")],
};

export const HOME_BLOCKS: Block[] = [heroBlock, featureSplitBlock, habitShowcaseBlock, featureIndexBlock, stepsBlock, ctaBandBlock];
