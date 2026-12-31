"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Folder, Plus } from "lucide-react";
import ToastHost from "@/app/components/ToastHost";
import LoadingPage from "@/app/components/loader";
import LoadError from "@/app/components/LoadError";
import { PAGE_IN_CLASS } from "@/app/components/loaderClasses";
import { Button } from "@/app/components/ui/button";
import { Tabs } from "@/app/components/ui/controls";
import { EmptyState } from "@/app/components/ui/display";
import type { ProjectsOverview } from "@/app/contracts/responses";
import { useToastController } from "@/hooks/useToastController";
import { useFirstLoad, usePageIn, usePresence } from "@/hooks/usePresence";
import { useWarm } from "@/hooks/useWarm";
import { takeFlashToast } from "@/lib/flashToast";
import { useTrashUndo } from "@/app/components/trash/useTrashUndo";
import { loadStateOf } from "@/lib/query/loadState";
import { useProjectsOverview, useSessionUserId } from "@/lib/query/queries";
import { TableLoading } from "@/app/components/table/TableLoading";
import { ScopeTabs, ViewTabs } from "@/app/components/table/ViewTabs";
import { projectHref, writeProjectView } from "@/lib/projectView";
import ProjectEditorDialog from "./ProjectEditorDialog";
import { HEADING, ProjectList } from "./ProjectRow";
import {
  EMPTY_COPY,
  EMPTY_TAB_COPY,
  LIST_HEADINGS,
  PROJECT_TABS,
  SHARED_SUBTITLE,
  focusText,
  layoutFromParam,
  projectsHref,
  projectsSubtitle,
  rowsForTab,
  tabFromParam,
  tabLabels,
  tasksDoneRest,
  type ProjectTab,
  type ProjectsLayout,
} from "./projectCopy";
import { useProjectEditor } from "./useProjectEditor";

// PERF-03: the Boards and Table views are chunks of their own, fetched when the page is idle.
const loadBoards = () => import("@/app/components/boards/BoardsView");
const loadTable = () => import("@/app/components/table/AllTasksTable");
const BoardsView = dynamic(loadBoards, { ssr: false });
const AllTasksTable = dynamic(loadTable, { ssr: false, loading: TableLoading });

const NO_TASK_EDITOR = { close: () => {} };
const TITLE = "font-head [font-weight:var(--w-head)] text-[28px] leading-[34px] tracking-[-.015em] md:text-[34px] md:leading-10";

/** Nothing at all to list: no own project and nothing shared. */
const isEmptyOverview = (d: ProjectsOverview) => d.projects.length === 0 && d.shared.length === 0;

/**
 * The projects list (board 08, plan 55-R3b §1). One request (`/projects/overview`) feeds the subtitle, the tabs,
 * the week line, the rows and "Shared with me". Every row is a link to `/projects/[id]`; the old cards and
 * the view-project modal are gone. `/projects` renders inside the signed-in layout (`MainLayout`).
 */
export default function ProjectsView() {
  useWarm(loadBoards);
  useWarm(loadTable);
  const toast = useToastController();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const projectEditor = useProjectEditor(toast, NO_TASK_EDITOR, headingRef);
  const router = useRouter();
  const params = useSearchParams();
  const tab = tabFromParam(params?.get("tab"));
  const layout = layoutFromParam(params?.get("view"));
  const from = params?.get("from") || null;
  const me = useSessionUserId() ?? "";

  const query = useProjectsOverview();
  const state = loadStateOf(query, isEmptyOverview);
  // UX-04: the loader is for the first load only; it plays its exit while the page rises in.
  const firstLoad = useFirstLoad(state.status === "loading");
  const loader = usePresence(firstLoad);
  const pageIn = usePageIn(loader.leaving);
  // One clock per render, so every row reads the same "today".
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [query.dataUpdatedAt]);

  // A project deleted or left on its page says so here (the page's own toast left with it).
  // FEAT-21: a project delete's toast offers Undo (restore from the trash).
  const { undoAction } = useTrashUndo(toast);
  useEffect(() => {
    const flash = takeFlashToast();
    if (flash) toast.success(flash.title, flash.description, undoAction(flash.undoTrashId ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  const setTab = (next: string) => {
    const t = tabFromParam(next);
    if (t !== tab) router.replace(projectsHref(t, layout, from), { scroll: false });
  };
  const setLayout = (next: ProjectsLayout) => router.replace(projectsHref(tab, next), { scroll: false });

  const retry = () => void query.refetch();
  const data = state.status === "ready" || state.status === "empty" ? state.data : null;
  const ownEmpty = !!data && data.projects.length === 0;
  const subtitle = data && !ownEmpty ? projectsSubtitle(data.counts) : null;
  const table = layout === "table" && !!data;
  const anyBoards = !!data && (!ownEmpty || data.shared.length > 0);

  return (
    <>
      <ToastHost controller={toast} />
      <div
        className={`flex flex-col gap-6 font-body text-base leading-6 ${pageIn.active ? PAGE_IN_CLASS : ""}`}
        onAnimationEnd={pageIn.onAnimationEnd}
      >
        {state.status !== "loading" && !table && (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <h1 ref={headingRef} tabIndex={-1} className={`${TITLE} outline-none`}>
                Projects
              </h1>
              {subtitle ? <p className="text-secondary">{subtitle}</p> : null}
            </div>
            <div className="flex basis-full flex-wrap items-center gap-3 md:basis-auto">
              {anyBoards && (
                <ViewTabs value={layout} onChange={setLayout} />
              )}
              {!ownEmpty && (
                <Button className="flex-1 md:flex-none" onClick={() => projectEditor.open()}>
                  <Plus aria-hidden="true" strokeWidth={2} />
                  New project
                </Button>
              )}
            </div>
          </div>
        )}

        {state.status === "error" && (
          <LoadError widget="your projects" failure={state.failure} onRetry={retry} retrying={query.isFetching} />
        )}

        {state.status === "ready" && state.refreshFailure && (
          <LoadError widget="your projects" failure={state.refreshFailure} onRetry={retry} retrying={query.isFetching} variant="compact" />
        )}

        {data && ownEmpty && !table && (
          <EmptyState
            icon={<Folder strokeWidth={2} />}
            title={EMPTY_COPY.title}
            body={EMPTY_COPY.body}
            action={
              <Button onClick={() => projectEditor.open()}>
                <Plus aria-hidden="true" strokeWidth={2} />
                {EMPTY_COPY.action}
              </Button>
            }
          />
        )}

        {data && layout === "list" && !ownEmpty && <OwnProjects data={data} tab={tab} now={now} onTab={setTab} />}

        {data && layout === "list" && <SharedProjects data={data} tab={tab} now={now} />}

        {table && (
          <AllTasksTable
            data={data}
            tab={tab}
            toast={toast}
            titleClass={TITLE}
            lead={
              <>
                <ViewTabs value="table" onChange={setLayout} />
                {from ? (
                  <ScopeTabs
                    all
                    onChange={() => {
                      writeProjectView(me, from, "table");
                      router.push(projectHref(from, "table"));
                    }}
                  />
                ) : null}
              </>
            }
          />
        )}

        {data && layout === "boards" && anyBoards && (
          <>
            <Tabs
              label="Filter projects"
              items={PROJECT_TABS.map((t) => ({ value: t, label: tabLabels(data.counts)[t] }))}
              value={tab}
              onValueChange={setTab}
              tabClassName="px-[14px]"
              className="self-start"
            />
            <BoardsView data={data} tab={tab} toast={toast} onNewBoard={() => projectEditor.open()} />
          </>
        )}
      </div>

      {/* After the page, outside its root (see DashboardView). */}
      {loader.mounted && <LoadingPage leaving={loader.leaving} />}

      <ProjectEditorDialog editor={projectEditor} />
    </>
  );
}

function OwnProjects({ data, tab, now, onTab }: { data: ProjectsOverview; tab: ProjectTab; now: Date; onTab: (t: string) => void }) {
  const labels = tabLabels(data.counts);
  const rows = rowsForTab(data.projects, tab);
  const { tasksDone, focusMinutes } = data.week;
  const strong = "font-heading [font-weight:var(--w-heading)] text-base leading-[22px] text-primary";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="Filter projects"
          items={PROJECT_TABS.map((t) => ({ value: t, label: labels[t] }))}
          value={tab}
          onValueChange={onTab}
          tabClassName="px-[14px]"
        />
        <p className="flex flex-wrap gap-x-6 gap-y-1 text-sm leading-5 text-secondary">
          <span>
            <b className={strong}>{tasksDone}</b> {tasksDoneRest(tasksDone)}
          </span>
          {focusMinutes > 0 ? (
            <span>
              <b className={strong}>{focusText(focusMinutes)}</b> focused
            </span>
          ) : null}
        </p>
      </div>
      <h2 className="sr-only">{LIST_HEADINGS[tab]}</h2>
      {rows.length > 0 ? (
        <ProjectList rows={rows} now={now} />
      ) : (
        <p className="rounded-card border border-border bg-surface-raised p-4 text-secondary md:px-5 md:py-[18px] desk:px-6 desk:py-5">
          {EMPTY_TAB_COPY[tab]}
        </p>
      )}
    </>
  );
}

/** FEAT-09 kept: projects someone shared with me, the same rows, filtered by the same tab. Hidden when none. */
function SharedProjects({ data, tab, now }: { data: ProjectsOverview; tab: ProjectTab; now: Date }) {
  const rows = rowsForTab(data.shared, tab);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="shared-projects-h" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="shared-projects-h" className={HEADING}>
          Shared with me
        </h2>
        <p className="text-sm leading-5 text-secondary">{SHARED_SUBTITLE}</p>
      </div>
      <ProjectList rows={rows} now={now} />
    </section>
  );
}
