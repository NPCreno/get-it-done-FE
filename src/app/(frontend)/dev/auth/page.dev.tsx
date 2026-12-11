import AuthPreview, { type AuthPreviewPage } from "./AuthPreview";

/**
 * R2: the auth pages in board 06's drawn states, development only (the `dev.tsx` page extension exists only in
 * `next dev`). `?page=login|signup|forgot|forgot-email`: `forgot` is FEAT-12's recovery-code reset, `forgot-email`
 * R2's email form (kept for FEAT-02). `&reset=1` shows the reset links on log in, `&left=N` log in's success alert
 * after a reset, `&state=empty` starts empty. Use the dev theme preview (`?theme=calm&mode=dark`).
 */
export default async function AuthDevPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; reset?: string; state?: string; left?: string }>;
}) {
  const { page, reset, state, left } = await searchParams;
  const pages: AuthPreviewPage[] = ["signup", "forgot", "forgot-email"];
  const which = pages.find((p) => p === page) ?? "login";
  return <AuthPreview page={which} reset={reset === "1"} empty={state === "empty"} left={left ?? null} />;
}
