/**
 * RD-6 (plan 58 §5): `/pricing` from board 05's structure with one plan, Free ("free for now", 2026-12-08).
 * The plan's five rows are board 05's, word for word; the rest is new copy (board 05 has placeholders).
 * Board 05's "Reserved: Pro plan" slot renders nothing (plan 54 §0.3).
 */
export const pricing = {
  title: "Pricing",
  lede: "Get It Done is free. Every feature, no card, no trial.",
  plan: {
    name: "Free",
    price: "$0",
    billing: "Free for now. No card needed.",
    features: [
      "Daily task list with projects",
      "Focus timer, 25 minutes on and 5 off",
      "Daily and weekly progress",
      "Reminders and a daily summary",
      "Light and dark themes",
    ],
    primaryCta: { label: "Get Started Free", url: "/signup" },
    secondaryCta: { label: "Try the Demo", url: "/demo" },
    note: "No account needed for the demo.",
  },
  questionsTitle: "Questions",
  questions: [
    {
      q: "Is it really free?",
      a: "Yes. Every feature in Get It Done is free to use. If paid plans come later, you'll hear about it first, and nothing you use today will be taken away.",
    },
    {
      q: "Do I need an account to try it?",
      a: "No. The demo opens the real dashboard with sample data, and nothing you do there is saved.",
    },
    {
      // R4a: account deletion closes the account at once and the hourly purge removes it after 30 days
      // (BE PURGE_AFTER_DAYS = 30, checked 2026-12-08).
      q: "Can I delete my account?",
      a: "Yes. Go to Settings, then Delete account. Your account is closed straight away and your data is removed after 30 days.",
    },
  ],
} as const;
