import type { Experience } from "../types";

/** Newest first (`order`). Dates only, never a count of years. */
export const experiences: Experience[] = [
  {
    id: "webee",
    title: "Frontend Developer",
    company: "Webee",
    location: "Remote",
    start: "2025-08",
    highlights: ["Frontend features for production web apps, integrations and API work, plus catching bugs beyond the ticket."],
    order: 1,
  },
  {
    id: "jairosoft",
    title: "Full-Stack Developer",
    company: "Jairosoft",
    start: "2024-06",
    end: "2025-08",
    highlights: ["Frontend and backend features, API integration, database work, debugging and maintenance."],
    // No `stack`: the Jairosoft stack stays hidden until the user confirms it (plan 54 §0.3).
    order: 2,
  },
];
