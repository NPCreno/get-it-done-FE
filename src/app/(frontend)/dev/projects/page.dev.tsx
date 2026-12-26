import { Suspense } from "react";
import ProjectsPreview from "./ProjectsPreview";

/**
 * R3: boards 08 and 09 with the boards' data, development only (the `dev.tsx` page extension exists only in
 * `next dev`). `?page=list|boards|view|missing` (`&tab=finished|archived` on the list; `boards` also needs
 * `&view=boards`, which ProjectsView reads). Use the dev theme preview
 * (`?theme=calm&mode=dark`) for the side-by-side check.
 */
export default async function ProjectsDevPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  const which = page === "view" || page === "missing" || page === "boards" ? page : "list";
  return (
    <Suspense fallback={null}>
      <ProjectsPreview page={which} />
    </Suspense>
  );
}
