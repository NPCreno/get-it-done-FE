/**
 * RD-6 (plan 58 §1): the homepage copy, word for word from board 21, shaped like Payload block data (plan 51 §2)
 * so Phase 7 (CMS-01) only swaps where this comes from. No HTML in strings: a heading's accent word is its own
 * field (`headingEm`), and it must occur in `heading` exactly once.
 */

export interface Cta {
  label: string;
  url: string;
}

export interface HeroBlock {
  blockType: "hero";
  eyebrow: string;
  heading: string;
  headingEm: string;
  body: string;
  primaryCta: Cta;
  secondaryCta: Cta;
  note: string;
  preview: "todaysWins";
}

export interface FeatureSplitBlock {
  blockType: "featureSplit";
  /** The section's anchor (`/#f`). */
  anchor?: string;
  eyebrow: string;
  heading: string;
  headingEm: string;
  body: string;
  visual: "dayWrap";
  reverse: boolean;
}

export interface HabitShowcaseBlock {
  blockType: "habitShowcase";
  eyebrow: string;
  heading: string;
  headingEm: string;
  body: string;
  visual: "monthCalendar";
  reverse: boolean;
  stats: { value: string; label: string }[];
}

export interface FeatureIndexBlock {
  blockType: "featureIndex";
  heading: string;
  headingEm: string;
  items: { title: string; body: string }[];
}

export interface StepsBlock {
  blockType: "steps";
  /** The section's anchor (`/#h`). */
  anchor?: string;
  heading: string;
  headingEm: string;
  items: { title: string; body: string }[];
}

export interface CtaBandBlock {
  blockType: "ctaBand";
  heading: string;
  headingEm: string;
  body: string;
  primaryCta: Cta;
  secondaryCta: Cta;
}

export type HomeBlock = HeroBlock | FeatureSplitBlock | HabitShowcaseBlock | FeatureIndexBlock | StepsBlock | CtaBandBlock;
export type BlockType = HomeBlock["blockType"];

/** The homepage's title and description (the CMS's `home.seo`; this is its fallback and seed). */
export const homeSeo = {
  title: "Get It Done: finish the day feeling good about it",
  description:
    "A free task tracker that gives you credit for what you finish: a daily wrap-up, quiet streaks and a monthly recap. Try the demo, no account needed.",
};

const SIGNUP: Cta = { label: "Get Started Free", url: "/signup" };
const DEMO: Cta = { label: "Try the Demo", url: "/demo" };

export const homeBlocks: HomeBlock[] = [
  {
    blockType: "hero",
    eyebrow: "A task tracker that keeps score kindly",
    heading: "Finish the day feeling good about it.",
    headingEm: "good",
    body: "Get-It-Done tracks your tasks, then gives you credit for them: a wrap-up of what you finished each day, streaks that build quietly, and a monthly recap you'll want to read.",
    primaryCta: SIGNUP,
    secondaryCta: DEMO,
    note: "The demo opens the real dashboard with sample data. No account needed.",
    preview: "todaysWins",
  },
  {
    blockType: "featureSplit",
    anchor: "f",
    eyebrow: "Your day, acknowledged",
    heading: "At the end of the day, a wrap, not a guilt list.",
    headingEm: "wrap",
    body: 'Tap "Wrap up the day" and see everything you finished. Anything left moves to tomorrow in one tap, with no red numbers and no "overdue" shame.',
    visual: "dayWrap",
    reverse: false,
  },
  {
    blockType: "habitShowcase",
    eyebrow: "Small habits, visible",
    heading: "Watch your month fill in.",
    headingEm: "fill in",
    body: "Every day you finish something, a dot fills in. Streaks build on their own, and on the first of the month you get a recap: totals, your best day, and where your effort went.",
    visual: "monthCalendar",
    reverse: true,
    stats: [
      { value: "87", label: "tasks done" },
      { value: "27", label: "active days" },
      { value: "13", label: "day streak" },
    ],
  },
  {
    blockType: "featureIndex",
    heading: "Everything a good day needs.",
    headingEm: "needs",
    items: [
      { title: "Tasks, priorities, statuses", body: "One line to add a task. Low, Medium or High, and Pending until it's Complete." },
      { title: "Projects and subtasks", body: "Group related work and split big jobs into steps you can actually finish." },
      { title: "A focus timer, your way", body: "25 minutes on one thing. Pick a dial, a ticket or a full-screen horizon." },
      { title: "Streaks and achievements", body: "Days in a row and milestones you reach along the way, never a penalty for a day off." },
      { title: "Three looks, light or dark", body: "Classic, Calm or Field notes. Make it feel like yours." },
    ],
  },
  {
    blockType: "steps",
    anchor: "h",
    heading: "How it works",
    headingEm: "works",
    items: [
      { title: "Plan a short list", body: "Write down today's few tasks. Three to five is plenty." },
      { title: "Do them, one at a time", body: "Start the timer, tick things off, watch the bar fill." },
      { title: "See it add up", body: "Wrap up the day, keep the streak, and read your month." },
    ],
  },
  {
    blockType: "ctaBand",
    heading: "Give yourself some credit.",
    headingEm: "credit",
    body: "Create a free account, or look around the demo first. The demo needs no account.",
    primaryCta: SIGNUP,
    secondaryCta: DEMO,
  },
];

/** Global `header`. */
export interface HeaderContent {
  nav: Cta[];
  primaryCta: Cta;
  secondaryCta: Cta;
  /** Board 13's menu sheet, under its two buttons. */
  menuNote: string;
}

/** Global `footer`. */
export interface FooterContent {
  tagline: string;
  columns: { heading: string; links: Cta[] }[];
  company: string;
}

/** Global `header` (board 21; the 768–1199 rule is board 13's). */
export const header: HeaderContent = {
  nav: [
    { label: "Features", url: "/#f" },
    { label: "How it works", url: "/#h" },
    { label: "Pricing", url: "/pricing" },
    // UPD-01: the release history (the CMS header gets it from the header_updates_link migration).
    { label: "Updates", url: "/updates" },
    { label: "Log in", url: "/login" },
  ],
  primaryCta: SIGNUP,
  secondaryCta: DEMO,
  /** Board 13's menu sheet, under its two buttons. */
  menuNote: "No account needed for the demo.",
};

/** Global `footer`, minimal (plan 58 §0.2): Company stays hidden until real pages exist; LEGAL-01's Legal column is added by `MarketingFooter`. */
export const footer: FooterContent = {
  tagline: "A task tracker that keeps score kindly.",
  columns: [
    {
      heading: "Product",
      links: [DEMO, { label: "Pricing", url: "/pricing" }, { label: "Log in", url: "/login" }, SIGNUP],
    },
  ],
  company: "Get It Done",
};
