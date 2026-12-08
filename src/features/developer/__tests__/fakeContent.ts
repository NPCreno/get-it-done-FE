import type { DeveloperContent, Project } from "../types";

/** Made-up content for tests (plan 60: tests never use the real profile or email). */
export function fakeProject(over: Partial<Project> & { slug: string; order: number }): Project {
  return {
    fileName: `${over.slug}.md`,
    title: `Project ${over.slug}`,
    status: "published",
    featured: false,
    context: "test",
    role: "Tester",
    label: `Label ${over.slug}`,
    summary: `Summary ${over.slug}`,
    tags: [{ label: "Alpha", primary: true }],
    ...over,
  };
}

export function fakeContent(over: Partial<DeveloperContent> = {}): DeveloperContent {
  return {
    profile: {
      name: "Ada Example",
      handle: "ada",
      role: "Test Engineer",
      headline: "Ada builds test fixtures.",
      summary: "A long made-up summary.",
      summaryShort: "A short made-up summary.",
      location: "Testville, Nowhere",
      locationShort: "Testville, NW",
      timezone: "GMT+0",
      availability: { open: true, label: "Open to test roles", labelShort: "Open to tests", note: "Made-up note" },
      workingSince: 2020,
      email: "ada@example.com",
      socials: [
        { kind: "github", url: "https://example.com/gh" },
        { kind: "linkedin", url: "https://example.com/li" },
      ],
    },
    experiences: [
      { id: "old", title: "Old Job", company: "OldCo", start: "2020-01", end: "2021-02", highlights: ["Did old things."], order: 2 },
      { id: "new", title: "New Job", company: "NewCo", location: "Remote", start: "2021-03", highlights: ["Does new things."], order: 1 },
    ],
    projects: [
      fakeProject({ slug: "second", order: 2, built: [{ title: "Built.", body: "Uses `code()` here." }] }),
      fakeProject({ slug: "hidden", order: 0, status: "draft" }),
      fakeProject({ slug: "first", order: 1, featured: true, links: { live: "https://example.com/live" } }),
    ],
    skills: [
      { name: "Beta", group: "frontend", order: 2 },
      { name: "Alpha CSS", nameShort: "Alpha", group: "frontend", order: 1 },
      { name: "Server", group: "backend", order: 1 },
      { name: "extra", omitShort: true, group: "testing", order: 2 },
      { name: "Vitest", group: "testing", order: 1 },
      { name: "cloud services", nameShort: "cloud", group: "alsoWorkedWith", order: 1 },
      { name: "robots", group: "alsoWorkedWith", order: 2 },
    ],
    education: [{ degree: "BS Testing", school: "Example University", schoolShort: "Ex. Univ.", endYear: 2019 }],
    learning: [
      { label: "Second", order: 2 },
      { label: "First", order: 1 },
    ],
    ...over,
  };
}
