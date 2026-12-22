"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useFormState } from "@/app/context/FormProvider";
import { getAccessToken, getWeekRange, parseJwt } from "@/app/utils/utils";
import {
  distributionMonthsSpec,
  distributionSpec,
  monthSpec,
  reviewMonthSpec,
  profileSpec,
  projectSpec,
  projectSummarySpec,
  projectsOverviewSpec,
  projectsSpec,
  projectTasksSpec,
  streakSpec,
  summarySpec,
  todaySpec,
  trendSpec,
  upcomingSpec,
} from "./specs";
import { ALL_TIME_WINDOW, bucketOf, msUntilNextBucket, windowFor } from "./window";
import { browserTimeZone } from "@/lib/whenLabel";
import { localDateIn, msUntilNextLocalDay } from "@/lib/localDay";

/** The context user once loaded, else the id inside the access token. */
export function useSessionUserId(): string | undefined {
  const { userData } = useFormState();
  const [tokenId, setTokenId] = useState<string | undefined>();
  useEffect(() => {
    const token = getAccessToken();
    setTokenId(token ? parseJwt(token)?.user?.user_id : undefined);
  }, []);
  return userData?.user_id ?? tokenId;
}

/**
 * One window per 5-minute bucket, shared by the task list, the summary and the
 * project tasks. The timer moves to the next bucket, which produces a NEW key.
 */
export function useTaskWindow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), msUntilNextBucket(now));
    return () => clearTimeout(timer);
  }, [now]);
  const bucket = bucketOf(now);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => windowFor(bucket * 5 * 60_000), [bucket]);
}

export function useProfile() {
  const id = useSessionUserId();
  return useQuery({ ...profileSpec(id ?? ""), enabled: !!id, staleTime: 5 * 60_000 });
}

export function useProjects() {
  const id = useSessionUserId();
  return useQuery({ ...projectsSpec(id ?? ""), enabled: !!id, staleTime: 60_000 });
}

export function useProject(projectId: string | undefined, opts: { enabled?: boolean } = {}) {
  const id = useSessionUserId();
  return useQuery({
    ...projectSpec(id ?? "", projectId ?? ""),
    enabled: !!id && !!projectId && opts.enabled !== false,
  });
}

export function useUpcomingTasks() {
  const id = useSessionUserId();
  const w = useTaskWindow();
  return useQuery({ ...upcomingSpec(id ?? "", w), enabled: !!id, placeholderData: keepPreviousData });
}

export function useProjectTasks(projectId: string | undefined) {
  const id = useSessionUserId();
  const w = useTaskWindow();
  return useQuery({
    ...projectTasksSpec(id ?? "", projectId ?? "", w),
    enabled: !!id && !!projectId,
    placeholderData: keepPreviousData,
  });
}

export function useDashboardSummary() {
  const id = useSessionUserId();
  const w = useTaskWindow();
  return useQuery({ ...summarySpec(id ?? "", w), enabled: !!id, placeholderData: keepPreviousData });
}

export function useCompletionTrend() {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  // The exact strings the request sends: week start and end of today.
  const range = getWeekRange(new Date().toISOString());
  return useQuery({
    ...trendSpec(id ?? "", { start: range.start, end: range.end }, tz),
    enabled: !!id,
    placeholderData: keepPreviousData,
  });
}

export function useTaskDistribution(month: string, year: string) {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  return useQuery({ ...distributionSpec(id ?? "", month, year, tz), enabled: !!id, placeholderData: keepPreviousData });
}

/** UX-07: the months of `year` whose distribution has a count (the month select's options). */
export function useDistributionMonths(year: string) {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  return useQuery({ ...distributionMonthsSpec(id ?? "", year, tz), enabled: !!id, placeholderData: keepPreviousData });
}

export function useStreak() {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  return useQuery({ ...streakSpec(id ?? "", tz), enabled: !!id });
}

/**
 * R6: today's date in the zone, as "YYYY-MM-DD". It moves at local midnight, and again whenever the tab comes back
 * (a sleeping laptop misses the timer), so the today key changes and the next refetch starts the new day.
 */
export function useLocalDate(tz: string): string {
  const [date, setDate] = useState(() => localDateIn(tz));
  useEffect(() => {
    const recheck = () => setDate(localDateIn(tz));
    recheck();
    const timer = setTimeout(recheck, msUntilNextLocalDay(tz) + 1_000);
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [tz, date]);
  return date;
}

/** R6: today's wins (the subtitle, the wins strip and the done toast's N read the same query). */
export function useToday() {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  const localDate = useLocalDate(tz);
  return useQuery({ ...todaySpec(id ?? "", tz, localDate), enabled: !!id });
}

/** R6: one month ("YYYY-MM") for the month card; the previous month stays on screen while the next loads. */
export function useMonth(month: string) {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  return useQuery({ ...monthSpec(id ?? "", month, tz), enabled: !!id, placeholderData: keepPreviousData });
}

/**
 * RD-5: the month in review ("YYYY-MM"). `enabled: false` asks nothing (the month card asks only when the
 * preferences say the card may show). The previous month stays on screen while the next loads.
 */
export function useReviewMonth(month: string, opts: { enabled?: boolean } = {}) {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  return useQuery({
    ...reviewMonthSpec(id ?? "", month, tz),
    enabled: !!id && !!month && opts.enabled !== false,
    placeholderData: keepPreviousData,
  });
}

/** R3: the projects list (board 08): every own project, the shared ones, the counts and this week. */
export function useProjectsOverview(opts: { enabled?: boolean } = {}) {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  return useQuery({ ...projectsOverviewSpec(id ?? "", tz), enabled: !!id && opts.enabled !== false, staleTime: 30_000 });
}

/** R3: the project page's header, About card and focus numbers (board 09). */
export function useProjectSummary(projectId: string | undefined) {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  return useQuery({ ...projectSummarySpec(id ?? "", projectId ?? "", tz), enabled: !!id && !!projectId, staleTime: 30_000 });
}

/** R3: every task of the project (open and done), for the project page. */
export function useAllProjectTasks(projectId: string | undefined) {
  const id = useSessionUserId();
  return useQuery({
    ...projectTasksSpec(id ?? "", projectId ?? "", ALL_TIME_WINDOW),
    enabled: !!id && !!projectId,
  });
}
