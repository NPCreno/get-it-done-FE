import type { Project } from "../types";

/**
 * Boards "Bento · profile" and "Bento · project case study", word for word. Content rules (HC-Build §5):
 * Stash It is a capstone for "a group of university students" (no school or client named, no claim it was
 * released); its API was the teammate's work (`owner: "teammate"`, outlined chips). DEV-02 (plan 63): screenshots
 * are static files in `public/developer/`, captured by `scripts/capture-portfolio.mjs`. Captions name screens and
 * add no claims; Stash It's alt text says the screens are recreations. DEV-03 (plan 67): HD files, desktop
 * 2880 × 1800, the phones 1170 × 2532 and 1080 × 2340; `pnpm cms:portfolio-media` uploads the same shots to Payload.
 */
const GET_IT_DONE_STACK = ["React", "Next.js", "TypeScript", "Node.js", "NestJS", "PostgreSQL", "TypeORM", "REST"];

const screen = (file: string, caption: string, alt: string) => ({
  src: `/developer/get-it-done/${file}.webp`,
  alt,
  caption,
  width: 2880,
  height: 1800,
  kind: "screen" as const,
});

const stashPhone = (file: string, caption: string, name: string, caseOnly = false) => ({
  src: `/developer/stash-it/${file}.webp`,
  alt: `Stash It ${name} screen, recreated from the app's code`,
  caption,
  width: 1080,
  height: 2340,
  ...(caseOnly ? { caseOnly: true } : {}),
});

export const projects: Project[] = [
  {
    slug: "get-it-done",
    fileName: "get-it-done.md",
    title: "Get It Done",
    status: "published",
    featured: true,
    order: 1,
    context: "solo, full stack",
    role: "Solo, full stack",
    label: "Featured project · solo, full stack",
    labelShort: "Featured · solo, full stack",
    summary:
      "A task app I'm building on my own to practise designing, building and maintaining a complete web app: front end, backend services, API communication, authentication and security.",
    summaryShort: "A task app I'm building solo to practise the whole stack: Next.js, NestJS REST API, PostgreSQL, auth and security.",
    // Plan 63 §3 order. "My month" is not here yet: it needs a local backend to capture (skipped in DEV-02).
    media: {
      kind: "screen",
      images: [
        screen("cover", "Today", "Get It Done's Today screen with sample data: today's wins, a 5-day streak, recent tasks and the completion trend"),
        screen("wrap-up", "Wrap up the day", "The Wrap up the day dialog: 4 of 6 tasks done, the streak and two tasks left for later"),
        screen("task-creator", "Task creator", "The Add new task dialog: title, description, priority, project, status, due date and repeat"),
        screen("focus", "Focus timer", "The Pomodoro focus timer, a dial set to 25 minutes"),
        screen("projects", "Projects", "The Projects list with six sample projects, each with its next task and a progress bar"),
        screen("themes", "Calm and Field notes themes", "The Today screen split in two: the Calm theme in dark mode on the left, Field notes in light mode on the right"),
        screen("home-light", "Homepage (light)", "The Get It Done homepage hero in light mode"),
        screen("home-dark", "Homepage (dark)", "The Get It Done homepage hero in dark mode"),
        {
          src: "/developer/get-it-done/mobile-today.webp",
          alt: "The Today screen on a phone, with sample data: the task counts, today's wins and recent tasks",
          caption: "Today on a phone",
          width: 1170,
          height: 2532,
          kind: "phone",
        },
      ],
    },
    tags: GET_IT_DONE_STACK.map((label) => ({ label, primary: true })),
    links: {
      live: "https://get-it-done-fe.vercel.app/",
      repoFrontend: "https://github.com/NPCreno/get-it-done-fe",
      repoBackend: "https://github.com/NPCreno/get-it-done-be",
    },
    // Plan 60 review decision 4: no case-study copy is drawn for Get It Done, so its case study is the header,
    // this Stack tile and the bottom row. Nothing else is invented.
    stack: [{ group: "App · my side", items: GET_IT_DONE_STACK, owner: "me" }],
  },
  {
    slug: "stash-it",
    fileName: "stash-it.md",
    title: "Stash It",
    status: "published",
    featured: false,
    order: 2,
    context: "capstone · two-person team",
    role: "Frontend Developer and Technical Lead",
    label: "Mobile app · capstone · two-person team",
    labelShort: "Mobile app · capstone · frontend lead",
    summary:
      "A personal finance tracker: wallets, monthly budgets per category, need-or-want tagging and spending charts. I led the frontend, its UI/UX and the stack; my teammate ran the project and built the API.",
    summaryShort: "Finance tracker with wallets, monthly budgets and spending charts. I led the frontend and UI/UX; my teammate built the API.",
    caseLabel: "Case study · mobile app",
    lede: "A personal finance tracker for students and first-time earners. Users record income and expenses across several wallets, set monthly budgets per category, tag each expense as a need or a want, and see their trends in charts.",
    facts: ["Capstone project", "Client: a group of university students", "Handed over to the client"],
    // The profile tile shows three phones; "Add transaction" is on the case study only.
    media: {
      kind: "phones",
      images: [
        stashPhone("budgets", "Budgets", "budgets"),
        stashPhone("finances", "Finances", "finances"),
        stashPhone("transaction", "Add transaction", "add transaction", true),
        stashPhone("statistics", "Statistics", "statistics"),
      ],
    },
    tags: ["React Native", "Expo", "TypeScript", "Reanimated", "Lottie"].map((label) => ({ label, primary: true })),
    roles: [
      { who: "Me", did: "Frontend, UI/UX, frontend architecture, the stack choice" },
      { who: "Teammate", did: "Project management, client requirements, the NestJS API" },
    ],
    built: [
      {
        title: "Budgets, end to end on the frontend.",
        body: "Monthly summary per wallet with progress bars, a create/edit form with category and wallet pickers, delete confirmation, validation, and backend errors shown to the user.",
      },
      {
        title: "The Finances section.",
        body: "Turned a single wallet screen into a hub for wallets and budgets: wallet details, transaction history, and creating, editing and deleting wallets.",
      },
      {
        title: "One transaction form for create and edit.",
        body: "A typed, reusable component that pre-fills from the selected transaction, with date picking and a keyboard-aware layout.",
      },
      {
        title: "An app-wide toast system.",
        body: "Reanimated and Lottie behind a `useToast()` Context hook, so every screen reports success, warnings and errors the same way.",
      },
      {
        title: "The first Statistics screen.",
        body: "Period and type filters, a chart sized from the device width, and a top-spending list.",
      },
      {
        title: "Frontend architecture as the app grew.",
        body: "Expo Router groups for auth and the signed-in app, shared state in Context providers, stricter types, and reusable UI components.",
      },
    ],
    highlights: [
      { title: "Protected routing", body: "Route groups for auth and the app, with layouts that redirect on the session loaded from secure storage." },
      { title: "One API layer", body: "A shared Axios client with typed request functions, and errors turned into messages people can read." },
      { title: "Unified forms", body: "Forms build their starting state from a record or defaults, so one component covers create and edit." },
      { title: "Animated feedback", body: "A safe-area-aware toast driven by Reanimated sequences, triggered through a ref behind a Context hook." },
      { title: "Charts that fit", body: "Several chart setups before a bar chart sized from the device width, readable on any screen." },
    ],
    stack: [
      {
        group: "App · my side",
        items: ["React Native", "Expo 54", "Expo Router", "TypeScript", "Axios", "React Context", "Reanimated", "Lottie", "gifted-charts", "Secure Store"],
        owner: "me",
      },
      { group: "API · built by my teammate", items: ["NestJS", "TypeORM", "PostgreSQL (Neon)", "JWT"], owner: "teammate" },
    ],
    team: {
      body: "We agreed payload shapes together when the screens needed different data. The backend, the notifications UI, the first design of the auth screens and the stats period navigation were my teammate's.",
      evidence: "70 of 119 non-merge frontend commits are mine",
    },
    nextTime: [
      "A caching layer such as TanStack Query.",
      "One place for the token, with sign-out on a 401.",
      "Split the 700-line form; add schema validation and tests.",
    ],
  },
  // Drafts (HC-Spec §6): no tile, no prev/next, no sitemap entry; their URLs 404. No copy is written for them yet.
  {
    slug: "hardware-to-cloud",
    fileName: "hardware-to-cloud.md",
    title: "Hardware to cloud",
    status: "draft",
    featured: false,
    order: 3,
    context: "",
    role: "",
    label: "",
    summary: "",
    tags: [],
  },
  {
    slug: "ml-mobile",
    fileName: "ml-mobile.md",
    title: "Machine learning with mobile",
    status: "draft",
    featured: false,
    order: 4,
    context: "",
    role: "",
    label: "",
    summary: "",
    tags: [],
  },
];
