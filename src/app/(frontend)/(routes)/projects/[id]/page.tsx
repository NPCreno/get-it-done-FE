"use client";
import { useParams } from "next/navigation";
import MainLayout from "@/app/components/MainLayout";
import ProjectPageView from "@/app/components/projects/ProjectPageView";

/** R3: the project page (board 09), replacing the view-project modal. Protected by the middleware. */
export default function ProjectPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  return (
    <MainLayout>
      <ProjectPageView key={id} projectId={id} />
    </MainLayout>
  );
}
