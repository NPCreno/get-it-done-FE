"use client";
import { Suspense } from "react";
import ProjectsView from "@/app/components/projects/ProjectsView";

export default function ProjectsPage() {
  // The tab lives in `?tab=` (useSearchParams).
  return (
    <Suspense fallback={null}>
      <ProjectsView />
    </Suspense>
  );
}
