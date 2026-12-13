import AuthPreview, { type AuthPreviewPage } from "./AuthPreview";

/**
 * R2: the auth pages in board 06's drawn states, development only (the `dev.tsx` page extension exists only in
 * `next dev`). `?page=login|signup|forgot|forgot-email|reset`:
 * - `forgot` is `/forgot-password` with FEAT-02's tabs: `&method=email|code`, `&sent=1` the email tab's sent
 *   state, `&unavailable=1` the code tab after a 503, `&email=off` the page without tabs (FEAT-12 only);
 * - `forgot-email` is R2's email form alone, in its sent state;
 * - `reset` is FEAT-02's `/reset-password`: `&state=notoken|error` (default the form with errors).
 * `&reset=1` shows the reset links on log in, `&left=N` log in's success alert after a reset, `&state=empty`
 * starts empty. Use the dev theme preview (`?theme=calm&mode=dark`).
 */
export default async function AuthDevPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    reset?: string;
    state?: string;
    left?: string;
    method?: string;
    sent?: string;
    unavailable?: string;
    email?: string;
  }>;
}) {
  const { page, reset, state, left, method, sent, unavailable, email } = await searchParams;
  const pages: AuthPreviewPage[] = ["signup", "forgot", "forgot-email", "reset"];
  const which = pages.find((p) => p === page) ?? "login";
  return (
    <AuthPreview
      page={which}
      reset={reset === "1"}
      empty={state === "empty"}
      left={left ?? null}
      method={method === "code" ? "code" : "email"}
      sent={sent === "1"}
      resetState={state === "notoken" ? "notoken" : state === "error" ? "error" : "form"}
      noEmail={email === "off"}
      unavailable={unavailable === "1"}
    />
  );
}
