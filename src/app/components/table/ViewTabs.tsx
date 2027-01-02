"use client";
import { useEffect, useRef } from "react";
import { Tabs } from "@/app/components/ui/controls";
import type { ProjectsLayout } from "@/app/components/projects/projectCopy";
import { BOARD_COPY } from "@/lib/boards";
import { claim, isCovered, pressed } from "@/lib/shortcutStore";
import { TABLE_COPY } from "@/lib/tableView";

const TAB = "px-[14px] max-sm:px-2.5";

/** FEAT-27 List | Boards | Table; inside one project also Timeline (FEAT-33). */
export function ViewTabs<T extends ProjectsLayout | "timeline" = ProjectsLayout>({ value, onChange, timeline = false }: { value: T; onChange: (v: T) => void; timeline?: boolean }) {
  const views = ["list", "boards", "table", ...(timeline ? ["timeline"] : [])] as T[];
  const next = views[(views.indexOf(value) + 1) % views.length];
  const latest = useRef(() => onChange(next));
  useEffect(() => {
    latest.current = () => onChange(next);
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || pressed(e) !== "view" || isCovered()) return;
      claim(e, "view");
      latest.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <Tabs
      label="Show projects as"
      items={[
        { value: "list", label: BOARD_COPY.listTab },
        { value: "boards", label: BOARD_COPY.boardsTab },
        { value: "table", label: TABLE_COPY.tab },
        ...(timeline ? [{ value: "timeline", label: "Timeline" }] : []),
      ]}
      value={value}
      onValueChange={(v) => {
        if (v !== value) onChange(v as T);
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
