"use client";
import { Tabs } from "@/app/components/ui/controls";
import type { ProjectsLayout } from "@/app/components/projects/projectCopy";
import { BOARD_COPY } from "@/lib/boards";
import { TABLE_COPY } from "@/lib/tableView";

const TAB = "px-[14px] max-sm:px-2.5";

/** FEAT-27 List | Boards | Table. */
export function ViewTabs({ value, onChange }: { value: ProjectsLayout; onChange: (v: ProjectsLayout) => void }) {
  return (
    <Tabs
      label="Show projects as"
      items={[
        { value: "list", label: BOARD_COPY.listTab },
        { value: "boards", label: BOARD_COPY.boardsTab },
        { value: "table", label: TABLE_COPY.tab },
      ]}
      value={value}
      onValueChange={(v) => {
        if (v !== value) onChange(v as ProjectsLayout);
      }}
      tabClassName={TAB}
    />
  );
}

/** FEAT-27 This project | All projects. */
export function ScopeTabs({ all, onChange }: { all: boolean; onChange: (all: boolean) => void }) {
  return (
    <Tabs
      label={TABLE_COPY.scope}
      items={[
        { value: "this", label: TABLE_COPY.thisProject },
        { value: "all", label: TABLE_COPY.allProjects },
      ]}
      value={all ? "all" : "this"}
      onValueChange={(v) => {
        if ((v === "all") !== all) onChange(v === "all");
      }}
      tabClassName={TAB}
    />
  );
}
