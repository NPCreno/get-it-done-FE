import type { Skill } from "../types";

/** No levels, bars or percentages (HC-Spec §4). */
export const skills: Skill[] = [
  { name: "React", group: "frontend", order: 1 },
  { name: "Next.js", group: "frontend", order: 2 },
  { name: "TypeScript", group: "frontend", order: 3 },
  { name: "JavaScript", group: "frontend", order: 4 },
  { name: "Tailwind CSS", nameShort: "Tailwind", group: "frontend", order: 5 },

  { name: "Node.js", group: "backend", order: 1 },
  { name: "NestJS", group: "backend", order: 2 },
  { name: "REST", group: "backend", order: 3 },

  { name: "PostgreSQL", group: "database", order: 1 },
  { name: "TypeORM", group: "database", order: 2 },

  { name: "Payload", group: "cms", order: 1 },

  { name: "Vitest", group: "testing", order: 1 },
  { name: "automated tests", omitShort: true, group: "testing", order: 2 },
  { name: "debugging", group: "testing", order: 3 },
  { name: "code reviews", group: "testing", order: 4 },

  { name: "Git", group: "tools", order: 1 },
  { name: "AI-assisted tools", group: "tools", order: 2 },

  { name: "DevOps", group: "alsoWorkedWith", order: 1 },
  { name: "cloud services", nameShort: "cloud", group: "alsoWorkedWith", order: 2 },
  { name: "hardware-to-cloud", group: "alsoWorkedWith", order: 3 },
  { name: "machine learning", nameShort: "ML", group: "alsoWorkedWith", order: 4 },
  { name: "mobile integration", nameShort: "mobile", group: "alsoWorkedWith", order: 5 },
];
