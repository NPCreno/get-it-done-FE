import R5Preview from "./R5Preview";

/**
 * R5: board 14 (the task creator) with the board's data, development only (the `dev.tsx` page extension exists
 * only in `next dev`). `?page=kit|empty|recurring|errors`. Use the dev theme preview (`?theme=calm&mode=dark`) for
 * the side-by-side check; open the 375 frame at a 375 px viewport.
 */
export default async function R5DevPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  const known = ["kit", "empty", "recurring", "errors"] as const;
  return <R5Preview page={known.find((k) => k === page) ?? "kit"} />;
}
