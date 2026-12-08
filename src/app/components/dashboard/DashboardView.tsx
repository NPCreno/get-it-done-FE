"use client";
import { useRef, type ReactNode } from "react";
import ToastHost from "@/app/components/ToastHost";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import LoadingPage from "@/app/components/loader";
import { PAGE_IN_CLASS } from "@/app/components/loaderClasses";
import ConfirmationModal from "@/app/components/modals/confirmation";
import TaskEditorDialog from "@/app/components/tasks/TaskEditorDialog";
import { useTaskEditor } from "@/app/components/tasks/useTaskEditor";
import { useTaskDelete } from "@/app/components/tasks/useTaskDelete";
import TaskDeleteConfirm from "@/app/components/tasks/TaskDeleteConfirm";
import { useToastController } from "@/hooks/useToastController";
import { useFirstLoad, usePageIn, usePresence } from "@/hooks/usePresence";
import DashboardHeader from "./DashboardHeader";
import DistributionCard from "./DistributionCard";
import MonthCard from "./MonthCard";
import StatsRow from "./StatsRow";
import StreakCard from "./StreakCard";
import TaskBoard from "./TaskBoard";
import TrendCard from "./TrendCard";
import WinsStrip from "./WinsStrip";
import { useDashboardData } from "./useDashboardData";

/**
 * The dashboard body, without a layout. `/dashboard` wraps it in `MainLayout`; `/demo` renders it
 * inside its own shell. It must stay free of layout-only hooks (profile, notifications, token
 * reads): the lint override in `.eslintrc.json` enforces that for this folder.
 * `notice` (RD-3): a card the signed-in dashboard puts under the header (the one-time "New: pick a look");
 * /demo passes none.
 */
export default function DashboardView({ notice }: { notice?: ReactNode } = {}) {

  // One toast controller for the page: the host and every handler below share it.
  const toast = useToastController();
  // The one task editor (create and update); the editor is the only writer of selectedTaskData.
  const editor = useTaskEditor(toast);
  const data = useDashboardData();
  // Where focus goes if a delete removes the button that opened the dialog.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const taskDelete = useTaskDelete(toast, editor, headingRef);
  const { requestDelete, requestRecurringDelete, confirmation } = taskDelete;
  // UX-04: the loader is for the first load only; it plays its exit while the page rises in.
  const firstLoad = useFirstLoad(data.pageLoading);
  const loader = usePresence(firstLoad);
  const pageIn = usePageIn(loader.leaving);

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

  return (
    // R1: the task rows below show the done moment's toast ("Done. That's N today." with Undo) here.
    <TaskToastContext.Provider value={toast}>
      <ToastHost controller={toast} />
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
            <StatsRow data={data} />
            <WinsStrip
              today={data.today}
              streak={data.streak}
              todayLoad={data.todayLoad}
              brandNew={data.summaryState.status === "ready" && data.dashboardData.all_tasks === 0}
              onAddFirst={() => editor.open({ mode: "create" })}
            />
            <div className="grid grid-cols-1 gap-4 min-[900px]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] min-[900px]:items-stretch min-[900px]:gap-5">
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
              <TrendCard data={data.taskCompletionData} load={data.trendLoad} />
              <DistributionCard data={data.taskDistributionData} load={data.distributionLoad} />
              <StreakCard streak={data.streak} load={data.streakLoad} />
              <MonthCard
                month={data.month}
                currentMonth={data.currentMonth}
                today={data.todayDate}
                data={data.monthData}
                load={data.monthLoad}
                onShow={data.showMonth}
              />
            </div>
          </>
        )}
      </div>

      {/* After the page in the DOM, so it paints over it; outside the root, whose page-in transform
          would otherwise become the overlay's containing block. */}
      {loader.mounted && <LoadingPage leaving={loader.leaving} />}

      <TaskEditorDialog editor={editor} projects={data.projectOptions} />

      <TaskDeleteConfirm flow={taskDelete} />

      {confirmation.open && (
        <ConfirmationModal
          onClose={confirmation.close}
          title="Delete Recurring Tasks"
          description="How would you like to delete these tasks?"
          actions={[
            { label: "Delete This Task Only", onClick: confirmation.deleteThisOnly, variant: "primary" },
            { label: "Delete All Recurring Tasks", onClick: confirmation.deleteAll, variant: "danger" },
            { label: "Cancel", onClick: confirmation.close },
          ]}
        />
      )}
    </TaskToastContext.Provider>
  );
}
