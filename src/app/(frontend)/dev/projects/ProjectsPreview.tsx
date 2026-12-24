"use client";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import AppShell from "@/app/components/shell/AppShell";
import ProjectsView from "@/app/components/projects/ProjectsView";
import ProjectPageView from "@/app/components/projects/ProjectPageView";
import { FormProvider, useFormState } from "@/app/context/FormProvider";
import { demoUserRecord } from "@/app/(frontend)/demo/demoUser";
import { installApiTransport, type ApiTransportRequest } from "@/lib/apiTransport";
import { createQueryClient } from "@/lib/query/client";
import { SharingContext } from "@/lib/sharing";
import { PROJECT_COLORS } from "@/lib/projectColors";

/*
 * R3 /dev/projects: boards 08 and 09 with the boards' own data, on an in-browser transport (no backend), for
 * the side-by-side check. Development only (page.dev.tsx). Dates are the boards' words relative to today
 * (the board's "Fri" is the last Friday, its "Thu 12 Nov" the next Thursday).
 * DEV-05: `?page=boards` is the Boards view (FEAT-15) with sample cards on every board, and the project page
 * has repeating tasks (BUG-10), for the portfolio screenshots.
 */

const USER_ID = "board-user";
const DAY = 86_400_000;

/** Local noon `days` from today. */
function day(days: number, hour = 12, minute = 0): string {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return new Date(d.getTime() + days * DAY).toISOString();
}

/** The last `weekday` (0 = Sunday) strictly before today, as a day offset (−1 … −7). */
function last(weekday: number): number {
  const today = new Date().getDay();
  const back = (today - weekday + 7) % 7 || 7;
  return -back;
}

/** The next `weekday` at least two days ahead. */
function next(weekday: number): number {
  const today = new Date().getDay();
  let ahead = (weekday - today + 7) % 7;
  if (ahead < 2) ahead += 7;
  return ahead;
}

/** Days to the next `weekday` after today (1 … 7): a weekly series' real next date, so tomorrow counts. */
function nextWeekly(weekday: number): number {
  return (weekday - new Date().getDay() + 7) % 7 || 7;
}

/** Days to today's date next month, or that month's last day when it is shorter. */
function nextMonthly(): number {
  const now = new Date();
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const lastDay = new Date(y, m + 2, 0).getDate();
  return Math.round((Date.UTC(y, m + 1, Math.min(d, lastDay)) - Date.UTC(y, m, d)) / DAY);
}

const BOARD_08: [string, number, number, string, string | null][] = [
  ["Website refresh", 7, 12, "Write the About page draft", day(0)],
  ["Move flat", 9, 16, "Book the van for the 28th", day(last(5))],
  ["Read 12 books this year", 10, 12, "Finish The Overstory", null],
  ["Spanish, A2 level", 14, 30, "Lesson 15: the past tense", day(1)],
  ["Q4 budget", 3, 8, "Compare energy quotes", day(next(4))],
  ["Garden reset", 2, 5, "Buy two bags of compost", day(next(6))],
];

const row = (i: number, [title, done, total, nextTitle, due]: (typeof BOARD_08)[number]) => ({
  project_id: i === 0 ? "website-refresh" : `p${i}`,
  title,
  description: i === 0 ? "New homepage, About and Contact pages before the December newsletter goes out." : null,
  color: PROJECT_COLORS[2].color,
  colorLabel: "Peach",
  due_date: null,
  createdAt: "2026-10-19T09:00:00.000Z",
  status: "active",
  finishedAt: null,
  total,
  done,
  nextTask: { task_id: `n${i}`, title: nextTitle, due_date: due },
  focusMinutes: i === 0 ? 200 : 0,
});

const OVERVIEW = {
  projects: [
    ...BOARD_08.map((r, i) => row(i, r)),
    { ...row(6, ["Kitchen paint", 6, 6, "", null]), status: "finished", finishedAt: day(last(4)), nextTask: null },
    { ...row(7, ["Tax return", 4, 4, "", null]), status: "finished", finishedAt: day(-12), nextTask: null },
    { ...row(8, ["Old blog", 3, 9, "Draft post", null]), status: "archived" },
  ],
  shared: [],
  counts: { active: 6, finished: 2, archived: 1, finishedThisMonth: 2 },
  week: { tasksDone: 27, focusMinutes: 550 },
};

type Extra = { project?: string; priority?: "Low" | "Medium" | "High"; subtasks?: [number, number]; repeat?: Record<string, unknown> };

/** Local `YYYY-MM-DD`, `days` from today (the repeat block's dates). */
function ymd(days: number): string {
  const d = new Date(Date.now() + days * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const sub = (taskId: string, i: number, done: boolean) => ({
  id: `${taskId}-s${i}`,
  taskSubInstance_id: `${taskId}-s${i}`,
  title: `Step ${i + 1}`,
  status: done ? "Complete" : "Pending",
  due_date: null,
  createdAt: "2026-10-20T09:00:00.000Z",
  updatedAt: "2026-10-20T09:00:00.000Z",
});

const subtasks = (taskId: string, counts: [number, number] | undefined) =>
  counts ? Array.from({ length: counts[1] }, (_, i) => sub(taskId, i, i < counts[0])) : [];

const task = (id: string, title: string, due: string | null, done: string | null = null, x: Extra = {}) => ({
  id,
  task_id: id,
  title,
  description: null,
  priority: x.priority ?? "Medium",
  status: done ? "Complete" : "Pending",
  due_date: due,
  createdAt: "2026-10-20T09:00:00.000Z",
  updatedAt: done ?? "2026-10-20T09:00:00.000Z",
  deletedAt: null,
  project_id: x.project ?? "website-refresh",
  user_id: USER_ID,
  creator_username: "rence",
  assignee_id: null,
  assignee_username: null,
  can_delete: true,
  completedAt: done,
  position: null,
  subInstances: subtasks(id, x.subtasks),
  template_id: x.repeat ? (x.repeat.template_id as string) : null,
  repeat: x.repeat ?? null,
});

/** BUG-10: a series row's repeat block (today's copy, else the next one). */
const repeat = (templateId: string, every: "Day" | "Week" | "Month", o: { days?: string[]; monthDay?: number; dueToday?: boolean; doneToday?: boolean; next: number; missed?: number[] }) => ({
  template_id: templateId,
  every,
  days: o.days ?? null,
  month_day: o.monthDay ?? null,
  occurrence_date: ymd(o.dueToday ? 0 : o.next),
  due_today: !!o.dueToday,
  done_today: !!o.doneToday,
  next_date: ymd(o.next),
  missed: (o.missed ?? []).map((d) => ({ task_id: `${templateId}-m${-d}`, date: ymd(d) })),
});

const TASKS = [
  task("r1", "Check the site analytics", day(0, 9), null, {
    repeat: repeat("tpl-analytics", "Day", { dueToday: true, next: 1, missed: [-2] }),
  }),
  task("r2", "Back up the CMS content", day(nextWeekly(5)), null, {
    repeat: repeat("tpl-backup", "Week", { days: ["Friday"], next: nextWeekly(5) }),
  }),
  task("r3", "Send the monthly newsletter", day(0, 8), day(0, 9, 12), {
    repeat: repeat("tpl-newsletter", "Month", { monthDay: new Date().getDate(), dueToday: true, doneToday: true, next: nextMonthly() }),
  }),
  task("t1", "Write the About page draft", day(0), null, { priority: "High", subtasks: [1, 4] }),
  task("t2", "Pick three photos for the homepage", day(0, 12, 30)),
  task("t3", "Update the contact form wording", day(1), null, { priority: "Low" }),
  task("t4", "Check every page on a phone", day(last(5)), null, { priority: "High" }),
  task("t5", "Ask Jo for feedback on the draft", null),
  task("d1", "Choose the new colour palette", null, day(last(4))),
  task("d2", "Write the new homepage headline", null, day(last(3))),
  task("d3", "Export logo files for the web", null, day(last(2))),
  task("d4", "Collect the old page copy", null, day(-10)),
  task("d5", "List the pages to keep", null, day(-12)),
  task("d6", "Agree the sitemap", null, day(-14)),
  task("d7", "Set up the staging site", null, day(-16)),
];

/** DEV-05: a few cards on every other board, so each Boards column has work in it. */
const BOARD_TASKS: Record<string, ReturnType<typeof task>[]> = {
  "website-refresh": TASKS,
  p1: [
    task("b1", "Book the van for the 28th", day(last(5)), null, { project: "p1", priority: "High" }),
    task("b2", "Pack the kitchen", day(next(6)), null, { project: "p1", subtasks: [2, 5] }),
    task("b3", "Water the plants", day(0, 8), null, { project: "p1", repeat: repeat("tpl-plants", "Week", { days: ["Monday", "Thursday"], dueToday: true, next: 3 }) }),
    task("b4", "Change the address at the bank", null, null, { project: "p1", priority: "Low" }),
  ],
  p2: [
    task("c1", "Finish The Overstory", null, null, { project: "p2" }),
    task("c2", "Read for 20 minutes", day(0, 21), null, { project: "p2", repeat: repeat("tpl-read", "Day", { dueToday: true, next: 1 }) }),
    task("c3", "Pick the January book", day(next(3)), null, { project: "p2", priority: "Low" }),
  ],
  p3: [
    task("e1", "Lesson 15: the past tense", day(1), null, { project: "p3", priority: "High", subtasks: [0, 3] }),
    task("e2", "Practise 15 minutes", day(0, 7), day(0, 7, 20), { project: "p3", repeat: repeat("tpl-spanish", "Day", { dueToday: true, doneToday: true, next: 1 }) }),
    task("e3", "Book a speaking class", day(next(2)), null, { project: "p3" }),
  ],
  p4: [
    task("f1", "Compare energy quotes", day(next(4)), null, { project: "p4", priority: "High" }),
    task("f2", "Cancel the old gym plan", day(last(2)), null, { project: "p4" }),
    task("f3", "Review the bank statement", day(next(3)), null, { project: "p4", repeat: repeat("tpl-statement", "Month", { monthDay: 1, next: next(3) }) }),
  ],
  p5: [
    task("g1", "Buy two bags of compost", day(next(6)), null, { project: "p5" }),
    task("g2", "Prune the roses", null, null, { project: "p5", priority: "Low" }),
  ],
};

const SUMMARY = {
  ...row(0, BOARD_08[0]),
  due_date: day(0) /* "Aiming for": the board's free text "End of November" is shown as a date */,
  role: "owner",
  owner_username: "rence",
  open: 5,
  sessions: 8,
  lastWorkedAt: day(0, 10, 40),
  taskSessions: { t1: 1 },
};

async function transport(req: ApiTransportRequest): Promise<{ status: number; text: string }> {
  const ok = (data: unknown) => ({ status: 200, text: JSON.stringify({ status: "success", message: "ok", data }) });
  const p = req.path;
  if (req.method === "GET" && p === "/projects/overview") return ok(OVERVIEW);
  if (req.method === "GET" && p === "/projects/website-refresh/summary") return ok(SUMMARY);
  if (req.method === "GET" && p.endsWith("/summary")) return { status: 404, text: '{"message":"Project not found"}' };
  const byProject = req.method === "GET" ? /^\/tasks\/getTasksByProj\/([^/]+)$/.exec(p) : null;
  if (byProject) return { status: 200, text: JSON.stringify(BOARD_TASKS[byProject[1]] ?? []) };
  if (req.method === "GET" && /^\/projects\/[^/]+\/filters$/.test(p)) return ok({ filters: {}, sort: "manual" });
  if (req.method === "PUT" && /^\/projects\/[^/]+\/filters$/.test(p)) return ok(req.body ?? { filters: {}, sort: "manual" });
  if (req.method === "GET" && p.startsWith("/projects/getAll/")) return ok([]);
  if (req.method === "GET" && p.startsWith("/tasks/completion-trend/")) return ok([]);
  if (req.method === "PATCH") return ok(null);
  return { status: 501, text: '{"message":"Not in the board preview"}' };
}

function Identity({ children }: { children: ReactNode }) {
  const { userData, setUserData } = useFormState();
  useLayoutEffect(() => {
    setUserData({ ...demoUserRecord(Date.now()), user_id: USER_ID, fullname: "Rence Divina", username: "rence" });
  }, [setUserData]);
  return userData?.user_id === USER_ID ? <>{children}</> : null;
}

export default function ProjectsPreview({ page }: { page: "list" | "boards" | "view" | "missing" }) {
  const [qc] = useState(() => createQueryClient());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const release = installApiTransport(transport);
    setReady(true);
    return () => {
      setReady(false);
      release();
    };
  }, []);
  if (!ready) return null;
  return (
    <FormProvider>
      <Identity>
        <SharingContext.Provider value={false}>
          <QueryClientProvider client={qc}>
            <AppShell user={{ name: "Rence Divina", email: "rence@example.test" }} counts={{ notifications: 3 }} pathname="/projects">
              {page === "list" || page === "boards" ? <ProjectsView /> : <ProjectPageView projectId={page === "view" ? "website-refresh" : "gone"} />}
            </AppShell>
          </QueryClientProvider>
        </SharingContext.Provider>
      </Identity>
    </FormProvider>
  );
}
