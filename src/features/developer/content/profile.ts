import type { DeveloperProfile } from "../types";

/** Board "Bento · profile" (desktop and mobile), word for word. The email appears only on the page and in mailto links. */
export const profile: DeveloperProfile = {
  name: "Laurence Divinagracia",
  handle: "npcreno",
  role: "Frontend Developer",
  headline: "Frontend developer building modern, maintainable web apps.",
  summary:
    "React, Next.js and TypeScript first. Full-stack background in Node.js, NestJS and PostgreSQL, API integrations and auth flows. Computer Engineering graduate who cares about clean, maintainable code.",
  summaryShort: "React, Next.js and TypeScript first, with a full-stack background in NestJS, PostgreSQL, APIs and auth.",
  location: "Davao City, Philippines",
  locationShort: "Davao City, PH",
  timezone: "GMT+8",
  availability: {
    open: true,
    label: "Open to full-time remote frontend roles",
    labelShort: "Open to remote frontend roles",
    note: "React and Next.js focused · happy to talk now",
  },
  workingSince: 2024,
  email: "laurence.divinagracia25@gmail.com",
  socials: [
    { kind: "github", url: "https://github.com/NPCreno" },
    { kind: "linkedin", url: "https://www.linkedin.com/in/laurence-a%C3%B1asco-34a702274/" },
  ],
  // No résumé PDF and no photo yet (HC-Spec §6): the button and the photo render nothing until they are set.
};
