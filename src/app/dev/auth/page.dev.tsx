import AuthPreview from "./AuthPreview";

/**
 * R2: the auth pages in board 06's drawn states, development only (the `dev.tsx` page extension exists only in
 * `next dev`). `?page=login|signup|forgot`, `&reset=1` shows the reset links as drawn (they are hidden in the
 * app until FEAT-02), `&state=empty` starts empty. Use the dev theme preview (`?theme=calm&mode=dark`).
 */
export default async function AuthDevPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; reset?: string; state?: string }>;
}) {
  const { page, reset, state } = await searchParams;
  const which = page === "signup" || page === "forgot" ? page : "login";
  return <AuthPreview page={which} reset={reset === "1"} empty={state === "empty"} />;
}
