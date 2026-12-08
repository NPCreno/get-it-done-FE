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

const task = (id: string, title: string, due: string | null, done: string | null = null) => ({
  id,
  task_id: id,
  title,
  description: null,
  priority: "Medium",
  status: done ? "Complete" : "Pending",
  due_date: due,
  createdAt: "2026-10-20T09:00:00.000Z",
  updatedAt: done ?? "2026-10-20T09:00:00.000Z",
  deletedAt: null,
  project_id: "website-refresh",
  user_id: USER_ID,
  creator_username: "rence",
  assignee_id: null,
  assignee_username: null,
  can_delete: true,
  completedAt: done,
});

const TASKS = [
  task("t1", "Write the About page draft", day(0)),
  task("t2", "Pick three photos for the homepage", day(0, 12, 30)),
  task("t3", "Update the contact form wording", day(1)),
  task("t4", "Check every page on a phone", day(last(5))),
  task("t5", "Ask Jo for feedback on the draft", null),
  task("d1", "Choose the new colour palette", null, day(last(4))),
  task("d2", "Write the new homepage headline", null, day(last(3))),
  task("d3", "Export logo files for the web", null, day(last(2))),
  task("d4", "Collect the old page copy", null, day(-10)),
  task("d5", "List the pages to keep", null, day(-12)),
  task("d6", "Agree the sitemap", null, day(-14)),
  task("d7", "Set up the staging site", null, day(-16)),
];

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
  if (req.method === "GET" && p === "/tasks/getTasksByProj/website-refresh") return { status: 200, text: JSON.stringify(TASKS) };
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

export default function ProjectsPreview({ page }: { page: "list" | "view" | "missing" }) {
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
              {page === "list" ? <ProjectsView /> : <ProjectPageView projectId={page === "view" ? "website-refresh" : "gone"} />}
            </AppShell>
          </QueryClientProvider>
        </SharingContext.Provider>
      </Identity>
    </FormProvider>
  );
}
