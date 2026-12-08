import { Suspense } from "react";
import R4Preview from "./R4Preview";

/**
 * R4: boards 10 and 11 with the boards' data, development only (the `dev.tsx` page extension exists only in
 * `next dev`). `?page=notifications|settings`. Use the dev theme preview (`?theme=calm&mode=dark`) for the
 * side-by-side check.
 */
export default async function R4DevPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  return (
    <Suspense fallback={null}>
      <R4Preview page={page === "settings" ? "settings" : "notifications"} />
    </Suspense>
  );
}
