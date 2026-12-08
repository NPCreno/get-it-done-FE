"use client";
import { Suspense } from "react";
import MainLayout from "@/app/components/MainLayout";
import ProjectsView from "@/app/components/projects/ProjectsView";

export default function ProjectsPage() {
  return (
    <MainLayout>
      {/* The tab lives in `?tab=` (useSearchParams). */}
      <Suspense fallback={null}>
        <ProjectsView />
      </Suspense>
    </MainLayout>
  );
}
