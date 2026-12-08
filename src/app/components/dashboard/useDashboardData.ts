"use client";
import { useState } from "react";
import { useFormState } from "@/app/context/FormProvider";
import {
  useCompletionTrend,
  useDashboardSummary,
  useLocalDate,
  useMonth,
  useProjects,
  useStreak,
  useTaskDistribution,
  useToday,
  useUpcomingTasks,
} from "@/lib/query/queries";
import { loadStateOf } from "@/lib/query/loadState";
import { isEmptyDistribution, isEmptyList, never } from "@/lib/query/emptiness";
import { browserTimeZone } from "@/lib/whenLabel";
import { shiftMonth } from "@/lib/localDay";
import type { IProject } from "@/app/interface/IProject";
import type { ITask } from "@/app/interface/ITask";
import type { IDashboardData } from "@/app/interface/IDashboardData";
import type { ITaskCompletionTrendData } from "@/app/interface/ITaskCompletionTrendData";
import type { ITaskDistribution } from "@/app/interface/ITaskDistribution";
import type { CardLoad } from "./CardStatus";

const NO_PROJECTS: IProject[] = [];
const NO_TASKS: ITask[] = [];
const NO_TREND: ITaskCompletionTrendData[] = [];
const NO_DISTRIBUTION: ITaskDistribution[] = [];
const EMPTY_DASHBOARD: IDashboardData = {
  all_tasks: 0,
  pending_tasks: 0,
  complete_tasks: 0,
  all_projects: 0,
};

/**
 * The Today page's queries and their load states (board 18).
 * Server data is owned by query hooks (src/lib/query): one key per request parameter set, cancellation, and
 * invalidation from mutations. R6: every analytics request carries the device zone; today and the month sit under
 * the analytics prefix, so a task change refreshes them with the rest.
 */
export function useDashboardData() {
  const { selectedMonth, selectedYear } = useFormState();
  const tz = browserTimeZone();
  // "YYYY-MM-DD" in the zone; it moves at midnight, so "<Month> so far" and today's outline move with it.
  const todayDate = useLocalDate(tz);
  const currentMonth = todayDate.slice(0, 7);
  // The month card's month; null follows the current month (a page left open past month end moves with it).
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);
  const month = pickedMonth && pickedMonth < currentMonth ? pickedMonth : currentMonth;

  const projectsQuery = useProjects();
  const upcoming = useUpcomingTasks();
  const summary = useDashboardSummary();
  const trend = useCompletionTrend();
  const distribution = useTaskDistribution(selectedMonth, selectedYear);
  const streak = useStreak();
  const today = useToday();
  const monthQuery = useMonth(month);
  // options only: errors here are not shown as empty UI
  const projectOptions = projectsQuery.data ?? NO_PROJECTS;
  // One policy decides what every widget shows (never `data ?? EMPTY`).
  const upcomingState = loadStateOf(upcoming, isEmptyList);
  const summaryState = loadStateOf(summary, never);
  const trendState = loadStateOf(trend, isEmptyList);
  const distributionState = loadStateOf(distribution, isEmptyDistribution);
  const streakState = loadStateOf(streak, never);
  const todayState = loadStateOf(today, never);
  const monthState = loadStateOf(monthQuery, never);
  const loadOf = (state: CardLoad["state"], q: { refetch: () => unknown; isFetching: boolean }): CardLoad => ({
    state,
    onRetry: () => void q.refetch(),
    retrying: q.isFetching,
  });
  return {
    projectOptions,
    upcoming,
    summary,
    upcomingState,
    summaryState,
    tasks: upcoming.data ?? NO_TASKS,
    dashboardData: summary.data ?? EMPTY_DASHBOARD,
    taskCompletionData: trend.data ?? NO_TREND,
    taskDistributionData: distribution.data ?? NO_DISTRIBUTION,
    selectedMonth,
    streak: streakState.status === "ready" ? streakState.data : undefined,
    today: todayState.status === "ready" ? todayState.data : undefined,
    monthData: monthState.status === "ready" ? monthState.data : undefined,
    todayDate,
    currentMonth,
    month,
    showMonth: (by: -1 | 1) => setPickedMonth(shiftMonth(month, by)),
    trendLoad: loadOf(trendState, trend),
    distributionLoad: loadOf(distributionState, distribution),
    streakLoad: loadOf(streakState, streak),
    todayLoad: loadOf(todayState, today),
    monthLoad: loadOf(monthState, monthQuery),
    // First load only. On error the page never waits: the shell renders with the error widgets.
    pageLoading: upcomingState.status === "loading" || summaryState.status === "loading",
  };
}

export type DashboardData = ReturnType<typeof useDashboardData>;
