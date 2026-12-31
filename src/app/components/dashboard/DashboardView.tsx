"use client";
import dynamic from "next/dynamic";
import { Suspense, useCallback, useRef, useState, type ReactNode } from "react";
import ToastHost from "@/app/components/ToastHost";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import LoadingPage from "@/app/components/loader";
import { PAGE_IN_CLASS } from "@/app/components/loaderClasses";
import TaskEditorDialog from "@/app/components/tasks/TaskEditorDialog";
import LinkedTaskOpener from "@/app/components/search/LinkedTaskOpener";
import type { ITask } from "@/app/interface/ITask";
import { useTaskEditor } from "@/app/components/tasks/useTaskEditor";
import { useTaskDelete } from "@/app/components/tasks/useTaskDelete";
import TaskDeleteConfirm from "@/app/components/tasks/TaskDeleteConfirm";
import RecurringDeleteConfirm from "@/app/components/tasks/RecurringDeleteConfirm";
import { useToastController } from "@/hooks/useToastController";
import { useWarm } from "@/hooks/useWarm";
import type { ToastController } from "@/hooks/toastController";
import type { Today } from "@/app/contracts/responses";
import { useFirstLoad, usePageIn, usePresence } from "@/hooks/usePresence";
import WidgetBoundary from "@/app/components/errors/WidgetBoundary";
import { WIDGET_LABELS } from "@/app/components/bulletin/catalog";
import type { WidgetType } from "@/app/contracts/bulletin";
import DashboardHeader from "./DashboardHeader";
import DistributionCard from "./DistributionCard";
import MonthCard from "./MonthCard";
import StatsRow from "./StatsRow";
import StreakCard from "./StreakCard";
import TaskBoard from "./TaskBoard";
import TrendCard from "./TrendCard";
import WinsStrip from "./WinsStrip";
import { useDashboardData } from "./useDashboardData";

/** PERF-03: a chunk of its own, fetched when the page is idle. */
const loadWrap = () => import("./WrapDialog");
const WrapDialog = dynamic(loadWrap, { ssr: false });

/**
 * The dashboard body, without a layout. `/dashboard` renders it inside the signed-in layout (`MainLayout`);
 * `/demo` renders it inside its own shell. It must stay free of layout-only hooks (profile, notifications, token
 * reads): the lint override in `.eslintrc.json` enforces that for this folder.
 * `notice` (RD-3): a card the signed-in dashboard puts under the header (the one-time "New: pick a look");
 * /demo passes none.
 * RD-5 (board 19): "Wrap up the day" opens `WrapDialog` here (also in /demo). The signed-in page adds `prompt` (the
 * evening prompt or the month card, in the `notice` slot) and `monthReviewHref` (the month card's link to
 * `/month`); /demo passes neither, so it asks for no preferences and links nowhere it can't go.
 */
export interface DashboardPromptContext {
  today: Today | undefined;
  /** Local "YYYY-MM-DD". */
  todayDate: string;
  openWrap: () => void;
  /** How many times the wrap dialog has opened on this page (the evening prompt counts as seen once it has). */
  wrapOpens: number;
  toast: ToastController;
}

/**
 * FEAT-16: the cards the Bulletin dashboard places (built here, where their data lives), the projects for its
 * board widgets, and the page's toast.
 */
export interface DashboardBulletinContext {
  cards: Record<"taskBoard" | "trend" | "distribution" | "streak" | "month" | "wins", ReactNode>;
  projects: ReturnType<typeof useDashboardData>["projectOptions"];
  toast: ToastController;
}

/** ARCH-04: wraps each card in its own error boundary, named as the Bulletin catalog names it. */
function guardCards<K extends WidgetType>(raw: Record<K, ReactNode>): Record<K, ReactNode> {
  const out = {} as Record<K, ReactNode>;
  for (const key of Object.keys(raw) as K[]) {
    out[key] = (
      <WidgetBoundary key={key} name={WIDGET_LABELS[key].name}>
        {raw[key]}
      </WidgetBoundary>
    );
  }
  return out;
}

export interface DashboardViewProps {
  notice?: ReactNode;
  prompt?: (ctx: DashboardPromptContext) => ReactNode;
  monthReviewHref?: (month: string) => string;
  /** FEAT-16: draw the Bulletin dashboard instead of the fixed (legacy) one. /demo passes none. */
  bulletin?: (ctx: DashboardBulletinContext) => ReactNode;
  /** Keep the first-load loader up (the page is still finding out which dashboard to draw). */
  holdLoader?: boolean;
}

export default function DashboardView({ notice, prompt, monthReviewHref, bulletin, holdLoader }: DashboardViewProps = {}) {

  // One toast controller for the page: the host and every handler below share it.
  const toast = useToastController();
  // The one task editor (create and update); the editor is the only writer of selectedTaskData.
  const editor = useTaskEditor(toast);
  const data = useDashboardData();
  // Where focus goes if a delete removes the button that opened the dialog.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const taskDelete = useTaskDelete(toast, editor, headingRef);
  const editorOpen = editor.open;
  const openLinked = useCallback((task: ITask) => editorOpen({ mode: "update", task }), [editorOpen]);
  const { requestDelete, requestRecurringDelete } = taskDelete;
  // UX-04: the loader is for the first load only; it plays its exit while the page rises in.
  const firstLoad = useFirstLoad(data.pageLoading || !!holdLoader);
  const loader = usePresence(firstLoad);
  const pageIn = usePageIn(loader.leaving);
  // RD-5: the wrap dialog, and how often it has opened (the evening prompt reads it as "seen").
  const [wrapOpen, setWrapOpen] = useState(false);
  const [wrapOpens, setWrapOpens] = useState(0);
  const wrapButtonRef = useRef<HTMLButtonElement>(null);
  useWarm(loadWrap);
  const openWrap = () => {
    setWrapOpen(true);
    setWrapOpens((n) => n + 1);
  };

  // Toast only. Counts and task lists come from the refetch, never from the message text.
  const notify = (message: string, type: "info" | "success" | "error" | "warning") => {
    toast.show(
      {
        title: type === "error" ? "Something Went Wrong" : "Task update",
        description: message,
        tone: type === "error" ? "error" : type === "warning" ? "warning" : "success",
      }
    );
  };

  // The Today cards, once: the legacy grid places them, and FEAT-16's Bulletin places them where the user put them.
  // ARCH-04: each card has its own error boundary, so one card that throws leaves the rest of Today working.
  const cards = guardCards<keyof DashboardBulletinContext["cards"]>({
    wins: (
      <WinsStrip
        today={data.today}
        streak={data.streak}
        todayLoad={data.todayLoad}
        brandNew={data.summaryState.status === "ready" && data.dashboardData.all_tasks === 0}
        onAddFirst={() => editor.open({ mode: "create" })}
        onWrapUp={openWrap}
        wrapButtonRef={wrapButtonRef}
      />
    ),
    taskBoard: (
      <TaskBoard
        data={data}
        doneToday={data.today?.doneCount}
        headingRef={headingRef}
        onNewTask={() => editor.open({ mode: "create" })}
        onEditTask={(task) => editor.open({ mode: "update", task })}
        onDeleteTask={requestDelete}
        onDeleteRecurring={requestRecurringDelete}
        notify={notify}
      />
    ),
    trend: <TrendCard data={data.taskCompletionData} load={data.trendLoad} />,
    distribution: <DistributionCard data={data.taskDistributionData} load={data.distributionLoad} />,
    streak: (
      <StreakCard
        streak={data.streak}
        load={data.streakLoad}
        week={data.taskCompletionData.map((d) => ({ date: d.date, day: d.day, done: d.completed > 0 }))}
      />
    ),
    month: (
      <MonthCard
        month={data.month}
        currentMonth={data.currentMonth}
        today={data.todayDate}
        data={data.monthData}
        load={data.monthLoad}
        onShow={data.showMonth}
        reviewHref={monthReviewHref?.(data.month)}
      />
    ),
  });

  return (
    // R1: the task rows below show the done moment's toast ("Done. That's N today." with Undo) here.
    <TaskToastContext.Provider value={toast}>
      <ToastHost controller={toast} />
      {/* FEAT-20: a search result's link opens its task here (looked up among all of my tasks). */}
      <Suspense fallback={null}>
        <LinkedTaskOpener allMine onOpen={openLinked} toast={toast} />
      </Suspense>
      {/* Board 18: the body font (500 15/22 in the theme's body face); one column below 900 px, the board's
          `1.35fr 1fr 1fr` grid from 900 px. The shell's content box is at most 1040 px wide. */}
      <div
        className={`flex w-full flex-col gap-4 text-[15px] font-medium leading-[22px] text-th-ink-hd [font-family:var(--dash-f-body)] min-[900px]:gap-5 ${pageIn.active ? PAGE_IN_CLASS : ""}`}
        onAnimationEnd={pageIn.onAnimationEnd}
      >
        {/* Once the first-load loader is gone the body stays: a refetch of a query in error with no
            data is "loading" again (TanStack v5), e.g. the UX-03 refetch on wake, and the widgets
            show their own loading state instead of the whole page going blank. */}
        {!firstLoad && (
          <>
            <DashboardHeader doneCount={data.today?.doneCount} />
            {notice}
            {prompt?.({ today: data.today, todayDate: data.todayDate, openWrap, wrapOpens, toast })}
            {bulletin ? bulletin({ cards, projects: data.projectOptions, toast }) : (
              <>
                <StatsRow data={data} />
                {cards.wins}
                <div className="grid grid-cols-1 gap-4 min-[900px]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] min-[900px]:items-stretch min-[900px]:gap-5">
                  {cards.taskBoard}
                  {cards.trend}
                  {cards.distribution}
                  {cards.streak}
                  {cards.month}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* After the page in the DOM, so it paints over it; outside the root, whose page-in transform
          would otherwise become the overlay's containing block. */}
      {loader.mounted && <LoadingPage leaving={loader.leaving} />}

      <TaskEditorDialog editor={editor} projects={data.projectOptions} />

      {data.today && wrapOpens > 0 && (
        <WrapDialog
          open={wrapOpen}
          onOpenChange={setWrapOpen}
          today={data.today}
          streak={data.streak}
          todayDate={data.todayDate}
          toast={toast}
          fallbackFocusRef={wrapButtonRef}
        />
      )}

      <TaskDeleteConfirm flow={taskDelete} />

      <RecurringDeleteConfirm flow={taskDelete} />
    </TaskToastContext.Provider>
  );
}
