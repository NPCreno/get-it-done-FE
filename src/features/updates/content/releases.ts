import type { Release, UpdatesSettings } from "../types";

/**
 * UPD-01: the code content for `/updates`. It is the fallback while the CMS is off or unreachable (CMS-01's rule:
 * the site never depends on the CMS) and what the `seed_releases` migration copies into the CMS once.
 * v1.0.0 to v1.10.0 come from the repository's version tags and the project board: the dates are the days each
 * release went live (Asia/Manila). Kept light on purpose: a few public, user-facing lines per release.
 * No personal data here.
 */

export const CODE_UPDATES_SETTINGS: UpdatesSettings = {
  title: "Updates",
  intro: "Everything that changed in Get It Done, newest first.",
  showTypeFilter: true,
  initialCount: 5,
  olderStep: 5,
};

export const CODE_RELEASES: Release[] = [
  {
    version: "1.10.0",
    releaseDate: "2027-01-02",
    releaseType: "minor",
    headline: "Stars, tags, a table view and bulk actions",
    summary: "Faster ways to add, sort and find your tasks, and to change many of them at once.",
    highlights: [
      { title: "Quick add", text: "Press N and type a task in one line, like: pay bill tomorrow 5pm !high +errand. A preview shows what it understood." },
      { title: "Table view", text: "See a project, or all of them, as a table. Edit cells in place, then filter, group and sort." },
      { title: "Bulk actions", text: "Select several tasks to move, tag, reschedule, finish or delete them together, with Undo." },
    ],
    changes: [
      { type: "new", area: "tasks", side: "both", text: "Star the tasks that matter: they stay at the top of your lists, and only you see your stars" },
      { type: "new", area: "tasks", side: "both", text: "Tags: add your own labels to tasks, filter any list by them and manage them in Settings" },
      { type: "new", area: "tasks", side: "app", text: "Quick add: type a task in one line with its date, time, priority, project and tags" },
      { type: "new", area: "projects", side: "both", text: "Table view, next to List and Boards, with cells you can edit in place" },
      { type: "new", area: "tasks", side: "both", text: "Bulk actions on Today, projects, Boards and the table: select tasks and change them together" },
      { type: "new", area: "tasks", side: "both", text: "Sort each list your way, or drag tasks into your own order; every list remembers its sort" },
      { type: "new", area: "tasks", side: "both", text: "More ways to repeat: weekdays, monthly or custom, with an end date or a number of times" },
      { type: "new", area: "other", side: "both", text: "Search everything from any page with Ctrl+K, or Cmd+K on a Mac" },
      { type: "new", area: "other", side: "both", text: "Trash: deleted tasks and projects can be restored for 30 days" },
      { type: "new", area: "other", side: "both", text: "A Feedback page to tell us what works and what doesn't" },
      { type: "improved", area: "today", side: "both", text: "Clearer subtasks: see the count on each row, rename them and add several in a row" },
      { type: "improved", area: "other", side: "app", text: "Pages load less up front, so the app opens faster" },
      { type: "fixed", area: "today", side: "app", text: "Long task titles have more room on phones and in narrow columns" },
      { type: "fixed", area: "tasks", side: "server", text: "Every copy of a repeating task keeps the priority you picked" },
      { type: "security", area: "account", side: "app", text: "Logging out clears more of what the app saved on a shared device" },
    ],
  },
  {
    version: "1.9.5",
    releaseDate: "2026-12-22",
    releaseType: "patch",
    headline: "Tasks added from a project stay in that project",
    changes: [
      { type: "fixed", area: "projects", side: "app", text: "A task you add or edit from a project page now shows that project, instead of an empty Project field" },
      { type: "improved", area: "projects", side: "app", text: "A repeating task's start date begins as today" },
      { type: "improved", area: "projects", side: "app", text: "Projects with no repeating tasks yet show a New repeating button" },
      { type: "fixed", area: "today", side: "app", text: "More room around task rows on the Calm and Field notes looks" },
    ],
  },
  {
    version: "1.9.4",
    releaseDate: "2026-12-22",
    releaseType: "patch",
    headline: "A shorter month list and a tidier streak card",
    changes: [
      { type: "improved", area: "today", side: "both", text: "The Task Distribution month picker lists only months where you finished something" },
      { type: "fixed", area: "today", side: "app", text: "The Productivity Streak card's content now sits in the middle of the card" },
    ],
  },
  {
    version: "1.9.3",
    releaseDate: "2026-12-16",
    releaseType: "patch",
    headline: "Repeating tasks no longer fill your project",
    changes: [
      { type: "fixed", area: "projects", side: "both", text: "A repeating task now shows once, in its own Repeating section, instead of one row for every upcoming day" },
      { type: "new", area: "projects", side: "app", text: "Each Board column pins its repeating tasks in a small block at the top, which you can fold away" },
      { type: "new", area: "projects", side: "both", text: "See the days you missed in the last week and mark each one done or skip it" },
      { type: "improved", area: "projects", side: "app", text: "Deleting a repeating task asks whether to remove just this one or stop it for good" },
    ],
  },
  {
    version: "1.9.2",
    releaseDate: "2026-12-15",
    releaseType: "patch",
    headline: "Bulletin widgets that fit their size, and a Text widget",
    changes: [
      { type: "improved", area: "today", side: "app", text: "Trend, streak, calendar and distribution widgets now rearrange themselves to fit the size you give them" },
      { type: "new", area: "today", side: "both", text: "A Text widget for headings, quotes, labels and handwritten notes on your Bulletin" },
      { type: "new", area: "today", side: "app", text: "Duplicate a sticker, bring it to the front or send it to the back, and rotate it with the keyboard" },
      { type: "improved", area: "today", side: "app", text: "Squarer widget corners, and the streak flame animates on long streaks" },
    ],
  },
  {
    version: "1.9.1",
    releaseDate: "2026-12-15",
    releaseType: "patch",
    headline: "A full-width Bulletin board and easier stickers",
    changes: [
      { type: "improved", area: "today", side: "app", text: "The Bulletin board now fills the screen, with a little space between its edge and the widgets" },
      { type: "new", area: "today", side: "app", text: "Rotate a sticker by dragging the handle at its corner, and move it forward or back from the bar under it" },
      { type: "fixed", area: "today", side: "app", text: "Adding a task and the timers now open above the Bulletin widgets and stickers" },
    ],
  },
  {
    version: "1.9.0",
    releaseDate: "2026-12-15",
    releaseType: "minor",
    headline: "Boards and the Bulletin dashboard",
    summary: "See a project as a board, and arrange your Today page the way you like it.",
    changes: [
      { type: "new", area: "projects", side: "both", text: "Boards: a project's tasks in columns, with filters" },
      { type: "new", area: "today", side: "both", text: "Bulletin: arrange your Today widgets yourself, with backgrounds and stickers (switch it on in your preferences)" },
      { type: "new", area: "other", side: "app", text: "This Updates page, with every release" },
      { type: "improved", area: "other", side: "app", text: "Many small layout fixes from your feedback" },
      { type: "improved", area: "account", side: "server", text: "A redesigned password reset email" },
      { type: "security", area: "account", side: "both", text: "Asking for a reset link no longer shows whether an account exists" },
    ],
  },
  {
    version: "1.8.0",
    releaseDate: "2026-12-13",
    releaseType: "minor",
    headline: "Recovery codes and password reset by email",
    summary: "Two new ways back into your account when you forget your password.",
    changes: [
      { type: "new", area: "account", side: "both", text: "Recovery codes: save a set of one-time codes in Settings and use one to reset your password" },
      { type: "new", area: "account", side: "both", text: "Forgot your password? Ask for a reset link by email from the sign-in page" },
      { type: "improved", area: "homepage", side: "app", text: "Sharper, high-resolution screenshots on the developer portfolio" },
      { type: "security", area: "other", side: "server", text: "A smaller, hardened server image" },
    ],
  },
  {
    version: "1.7.0",
    releaseDate: "2026-12-09",
    releaseType: "minor",
    headline: "Next.js 16 and a CMS behind the homepage",
    changes: [
      { type: "improved", area: "other", side: "app", text: "Upgraded to Next.js 16" },
      { type: "new", area: "homepage", side: "app", text: "The homepage and the developer portfolio are now edited in a CMS" },
      { type: "improved", area: "homepage", side: "app", text: "Real screenshots on the developer portfolio, served from a CDN" },
    ],
  },
  {
    version: "1.6.0",
    releaseDate: "2026-12-08",
    releaseType: "minor",
    headline: "New homepage, pricing and all three themes",
    summary: "A new public face for Get It Done, and every theme is now yours to pick.",
    changes: [
      { type: "new", area: "homepage", side: "app", text: "A new homepage and a pricing page in the Field notes look" },
      { type: "new", area: "settings", side: "app", text: "Classic, Calm and Field notes can all be picked in Settings, Appearance" },
      { type: "new", area: "homepage", side: "app", text: "A developer portfolio at /developer" },
    ],
  },
  {
    version: "1.5.0",
    releaseDate: "2026-12-08",
    releaseType: "minor",
    headline: "Wrap up the day and My month",
    changes: [
      { type: "new", area: "today", side: "both", text: "Wrap up the day: a short look back at what you finished" },
      { type: "new", area: "my-month", side: "both", text: "My month: your month in review, day by day" },
    ],
  },
  {
    version: "1.4.0",
    releaseDate: "2026-12-08",
    releaseType: "minor",
    headline: "The Today page and a new task creator",
    changes: [
      { type: "new", area: "today", side: "both", text: "A new Today page, built on the days of your own time zone" },
      { type: "improved", area: "tasks", side: "app", text: "A redesigned task creator" },
    ],
  },
  {
    version: "1.3.0",
    releaseDate: "2026-12-06",
    releaseType: "minor",
    headline: "Redesigned projects, notifications and Settings",
    changes: [
      { type: "improved", area: "projects", side: "both", text: "Redesigned projects list and project page, with status, overview and summary" },
      { type: "new", area: "projects", side: "both", text: "Focus sessions: Pomodoro rounds are saved against the task you focus on" },
      { type: "new", area: "settings", side: "both", text: "Notification preferences, password change and account delete in Settings" },
      { type: "improved", area: "account", side: "app", text: "Redesigned sign-in and sign-up pages" },
      { type: "fixed", area: "tasks", side: "server", text: "Recurring tasks now repeat on your local day" },
    ],
  },
  {
    version: "1.2.0",
    releaseDate: "2026-11-29",
    releaseType: "minor",
    headline: "Themes, Pomodoro styles and faster loading",
    changes: [
      { type: "new", area: "settings", side: "both", text: "Appearance settings, starting with the Classic theme" },
      { type: "new", area: "other", side: "both", text: "Three Pomodoro timer styles" },
      { type: "improved", area: "other", side: "app", text: "A notice while the server wakes up, a new loader and faster animations" },
      { type: "fixed", area: "account", side: "server", text: "Signing up with an email that is already taken now says so" },
      { type: "security", area: "account", side: "server", text: "Sign-in lockout now applies per account" },
    ],
  },
  {
    version: "1.1.0",
    releaseDate: "2026-11-23",
    releaseType: "minor",
    headline: "Claude connectors and shared tasks",
    changes: [
      { type: "new", area: "account", side: "both", text: "Connect Claude and other AI assistants with a sign-in, and manage them in Connected apps" },
      { type: "new", area: "tasks", side: "both", text: "Shared tasks with assignees" },
      { type: "improved", area: "other", side: "server", text: "Stronger data integrity behind the scenes" },
    ],
  },
  {
    version: "1.0.0",
    releaseDate: "2026-11-19",
    releaseType: "major",
    headline: "The baseline: security, project chat and the demo",
    changes: [
      { type: "new", area: "chat", side: "both", text: "Project chat with live updates and unread counts" },
      { type: "new", area: "other", side: "both", text: "Live notifications" },
      { type: "new", area: "homepage", side: "app", text: "Try the demo at /demo, no account needed" },
      { type: "security", area: "account", side: "both", text: "Sign-in tokens now live in secure, HttpOnly cookies" },
      { type: "fixed", area: "account", side: "server", text: "The sign-in email is no longer case-sensitive" },
    ],
  },
];
