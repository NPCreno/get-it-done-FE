"use client";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import ProjectPageView from "@/app/components/projects/ProjectPageView";

/** R3: the project page (board 09), replacing the view-project modal. Protected by the middleware. */
export default function ProjectPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  // The view lives in `?view=` (useSearchParams).
  return (
    <Suspense fallback={null}>
      <ProjectPageView key={id} projectId={id} />
    </Suspense>
  );
}
