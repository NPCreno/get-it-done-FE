# Architecture — Frontend

## Request flow
Browser → Vercel edge → Next.js proxy → page or BFF route handler → Railway → NestJS API

- Page loads pass through `src/proxy.ts` first (Next 16's Proxy, formerly Middleware; it runs on the Node runtime).
- Login and logout go through the BFF handlers in `src/app/api/auth/`.
- All other data calls are made from the browser straight to the backend (`NEXT_PUBLIC_API_URL`) through `apiClient` (`src/lib/apiClient.ts`), with a Bearer token read from the `access_token` cookie by `getAccessToken()`. `apiClient` never throws: it returns `ApiResult<T>` and unwraps the backend envelope. A guard 401 with code `TOKEN_INVALID`/`TOKEN_MISSING` triggers one refresh-and-retry; other 401s are ownership errors (`kind:'forbidden'`).

## Authentication
- **Tokens:** the backend issues an access token (short-lived, HS256) and a refresh token.
- **Cookies:** `POST /api/auth/login` sets `access_token` (readable by JS, needed for Bearer headers) and `refresh_token` (httpOnly, never visible to client JS). Both are `SameSite=Strict`, and `Secure` in production only.
- **Proxy decision order:**
  1. `/api/auth/login`, `/api/auth/signup`, `/api/auth/logout`, `/api/auth/refresh`, `/api/auth/recover` (FEAT-12) and the `/api/auth/password-reset` prefix (FEAT-02: `/request`, `/confirm`) pass through.
  2. `/`, `/login`, `/signup`, `/forgot-password`: allowed. A valid token redirects to `/dashboard`. An expired token is ignored. A forged or malformed token has its cookies cleared.
  3. Everything else needs a valid token. No tokens means redirect to `/login` (for `/oauth/authorize` only, `/login?next=<path+query>`; a signed-in visitor of a public page with a `next` that passes `safeNext` goes there instead of `/dashboard`).
  4. A missing access token with a refresh token triggers a refresh.
  5. A valid token with under 60 seconds left triggers a proactive refresh; if that refresh fails the request continues.
  6. An expired token triggers a refresh. Any other verification error (bad signature, malformed token, wrong claims) clears cookies and redirects to `/login`.
- **Signing:** the proxy uses `JWT_SECRET` (server-only, required at startup) and `HS256`. The backend signs with the same secret.
- **Content Security Policy (SEC-10):** `src/lib/csp.ts`, sent by the proxy on every response it answers. Site pages run only scripts from this origin carrying the request's nonce; styles stay `'unsafe-inline'`; `connect-src` is this origin, the API (https + wss), Vercel Blob and the Lottie fire. `/admin` is Report-Only for now; `/cms-api` and `/cms-media` are locked. Violations are logged by `POST /api/csp-report`.
- **Security boundary:** the proxy only decides what to render. The backend `AuthorizeGuard` verifies the Bearer token on every protected endpoint.

## Session refresh (rotation-safe)
- The backend rotates refresh tokens on every use but replays the same new pair for the old token within a grace window (default 30s), so concurrent refreshes (tabs, proxy, prefetch, client) are idempotent.
- Cookie `maxAge` always equals the JWT lifetime reported by the backend (`access_expires_in`, `refresh_expires_in`). No FE constants.
- Cookies are cleared only on a definitive backend verdict (`invalid`). Network errors, timeouts, 5xx, 429 and malformed responses never touch cookies.
- `POST /api/auth/refresh` is listed in the proxy `authApiRoutes`, otherwise the proxy would rotate the cookie first.
- Client: in-tab singleton plus Web Lock `gid-session`; logout only if the access cookie is unchanged since the attempt began.

## OAuth consent (FEAT-07d)
- The BE is the OAuth authorization server for MCP connectors, but its authorization endpoint is the FE page `/oauth/authorize`, because the user's session lives on the FE domain.
- The page checks the parameters (display only), then sends the raw parameters and the decision through the same-origin BFF `POST /api/oauth/decision`, which forwards them with the user's access token. The BE re-validates everything and returns `redirect_to`; the page navigates only to `https:` or loopback `http:` URLs.
- Framing `/oauth/:path*` is forbidden: `next.config.mjs` sends `X-Frame-Options: DENY` and the proxy's CSP has `frame-ancestors 'none'` (SEC-10).
- The client opens the page cross-site, so the `SameSite=Strict` session cookies are not sent and the proxy shows `/login?next=…` even to a signed-in user. The login page checks the session in the browser (`resumeConsentIfSignedIn`) and continues with a same-origin navigation, which sends the cookies.
- `apiClient` sends cookies to same-origin BFF routes only (the proxy guards them like pages); backend calls stay `credentials: "omit"`.

## Password reset (FEAT-12, FEAT-02)
- Two ways, both signed out and through BFF routes that forward only the contract fields with the attested client IP (`X-Internal-Secret` + `X-Client-IP`), so the BE rate limits per client: a recovery code (`/api/auth/recover`) and an email link (`/api/auth/password-reset/request`, `/confirm`; shared forwarder `api/auth/password-reset/forward.ts`). Bodies are never logged.
- `/forgot-password` is a server component: it reads the BE's `GET /auth/password-reset` (`emailEnabled`) through `readEmailResetEnabled()` (`api/auth/password-reset/status.ts`: a per-instance memo, 60 s for an answer, 10 s for "off" after an unreachable, slow (3 s) or malformed BE). With email on it renders the tabs (`ForgotPasswordTabs`, `?method=email|code` through `useSearchParams` and the native history API); otherwise only the recovery-code form. A 503 from the request route (a stale `true`) switches to the code tab.
- The email link is `/reset-password#token=…`. The fragment never reaches a server; `ResetPasswordView` reads it once (`consumeResetToken`), removes it with `history.replaceState` and keeps the token in component state only. The page sends no referrer and is `noindex`.

## Client IP
The client IP is audit data only. `getClientIp()` reads `x-real-ip`, then the leftmost `x-forwarded-for`, only when `TRUSTED_PROXY=vercel` (set in Vercel only); otherwise it returns an empty string. It is sent as `X-Client-IP` together with `X-Internal-Secret` (`INTERNAL_API_SECRET`), which lets the backend trust it. Without the secret nothing is sent. No third-party lookup is used and nothing waits on IP resolution.

## State management
No global store. Component state, `FormProvider` context for form handling, and direct API calls from pages. The pomodoro timer persists to `localStorage`.

## API contract
- `userRequests.ts` → backend `UserController` (`/user/*`)
- `projectsRequests.ts` → `ProjectsController` (`/projects/*`)
- `taskRequests.ts` → `TaskController` (`/tasks/*`)
- Notifications: a paged list plus read state (source of truth), and one SSE stream per tab that only signals "refetch". See `CLAUDE.md`. The same stream carries `chat` (FEAT-08) and `tasks` (FEAT-09: `{project_id}`, refetch that project's tasks, my board and the dashboard) events. Unknown notification types are dropped from the list, never fatal.
- `chatRequests.ts` → `ChatController` (`/chat/*`, FEAT-05) plus one WebSocket per tab at `/chat/ws` (`chatSocket.ts`). Unlike notifications, a chat event carries the message and patches the cache directly; only a (re)connect refetches. SEC-10's CSP `connect-src` allows the API's `wss:` origin (`apiSources` in `src/lib/csp.ts`).

## Transport contract (DATA-02)
- The backend is the runtime boundary (global ValidationPipe, whitelisted DTOs, server-derived identity). The FE mirrors its contract in `src/app/contracts/` and checks it two ways: request bodies are validated with zod before sending (`requestSchema`, failure kind `invalid_request`, nothing is sent), and unwrapped responses are validated after (`schema`, failure kind `invalid_response`).
- Forms stay on Formik + yup with their own value types; mappers are the only place form values become requests. Dates in forms are ISO strings or null.
- Response schemas follow the entities: nullable columns are `.nullable()`; text nulls become `''` (or undefined for user preferences) for display, and update mappers send `null` for `''`. Unknown extra keys are stripped, so a backend addition is not a break.
- Sync: `docs/api-contract.json` and `test/fixtures/responses/` in the BE are copied by `pnpm contract:sync`. Tests compare the FE literals with the JSON and parse every fixture with every schema.

## Server data cache (DATA-03)
- TanStack Query v5 owns every server resource. Keys are `['u', userId, ...]`, and each key equals the request parameters (a test builds the request from the key). Prefixes `tasks`, `analytics`, `projects`, `profile` are what mutations invalidate; `invalidation.ts` is the single matrix.
- Task window: `[bucketStart, bucketStart + 24h + 5min]` in absolute instants, a superset of the old `[now, now + 24h]`. A bucket change produces a new key; the previous window's data stays on screen as placeholder until the new one arrives.
- Cancellation: query functions forward TanStack's `signal` to `apiClient`; an aborted request is a cancellation, never retried, never toasted. Retries: one, only for network or timeout.
- Mutations: task-domain ones share `mutationKey ['taskData']`; only the last of an overlapping burst invalidates (`isMutating === 1`) and returns the promise, so `isPending` covers the refetch. Status mutations are optimistic with per-entity compare-and-swap rollback and `scope: task:<parentId>` serialization.
- Session boundaries: logout and session expiry call `clearQueryCache()` before navigating.
- Load states: `loadStateOf()` is the only policy. A failure is never shown as empty; cancellations and an ending session are silent; a failed refetch keeps the last good data with a compact retry. Error copy is fixed text from `describeLoadFailure()`, and query errors are logged as `[query] <resource> <kind> <status>` only.

## Demo transport seam and open routes (DEMO-01a)
- `apiClient` has one optional seam: `installApiTransport(transport)` (`src/lib/apiTransport.ts`). While a transport is installed, `execute` runs a transport branch FIRST: `validateRequest` (the real `requestSchema`) → `composeSignals(timeout, caller)` → the transport, raced against the composed signal so a transport that ignores its signal still yields `timeout` or `aborted`. The result goes through the same `toResult` as the real path, so response schemas still apply and a 401 is `forbidden` (never a refresh). `getAccessToken`, `refreshSession`, `expireSession`, `fetch` and the `window`/base-URL guards are not reached. With nothing installed the real path is unchanged. One owner at a time (a second install throws `"API transport already installed"`); a release only clears its own install.
- `src/app/(frontend)/demo/runtime.ts` is the only transport owner: an in-memory fake backend (`fake/`) serving the 15 dashboard routes, plus a private `QueryClient` that is never passed to `registerQueryClient`. Unknown routes answer 501 and never reach the network. `stop()` is cancelQueries → retire the store → clear the client → release the transport last.
- Proxy: `openRoutes` (`src/lib/openRoutes.ts`: `/demo` and `/demo/*`; since RD-6 also `/pricing`, `/robots.txt`, `/sitemap.xml` and `/opengraph-image`; since DEV-01c the `/developer` prefix; since FEAT-02 `/reset-password`, so a signed-in visitor is never redirected with the link's `#token` fragment) is matched before any auth logic: no token check, no cookie change, no redirect, even for signed-in users. It is separate from `publicRoutes`, which redirect signed-in users to the dashboard. `/demo` has no page until DEMO-01b.

## Appearance: theme and mode (RD-1)
- Two account choices: the theme family (`users.appTheme`: Classic, Calm, Field notes) and the mode (`users.theme`: light, dark, system). `src/lib/appearance.ts` resolves them (pure); `useAppearance()` is the only reader in components.
- Theme tokens are CSS variables in `src/styles/theme-tokens.css`, keyed on `<html data-theme data-mode>`; Tailwind's `th-*` colours read them. All three themes are enabled since RD-3c (plan 59, 2026-12-08); from 2026-11-29 until then Classic was the only one while plan 54 rebuilt the screens. RD-3 (plan 53b) built the Calm and Field notes loaders and wordmarks. Phase 2 (RD-2) moves screens onto them batch by batch; a component token's Classic value is the colour that screen had, so Classic doesn't move. In development, `?theme=`/`?mode=` preview a theme for a tab without saving it (`src/lib/themePreview.ts`); a production build ignores it. A project colour is data, not theme: the choices live in `src/lib/projectColors.ts`, and a card tint comes from `--pc-<colour>-a/b`, which change with the mode only (plan 52-2). shadcn/ui's colour variables (`--background`, `--popover`, `--primary`, `--accent`, …) are HSL triplets in the same theme blocks (plan 52-3); `--card` is the theme token, so Tailwind's `card` is `var(--card)`. `<html>` carries `class="dark"` when the resolved mode is dark (server `htmlClassName`, the inline `noFlash` script, `AppearanceSync`); no `dark:` utility is left in the app (the grep gate checks), so the class only serves libraries. The contrast test checks every token pair in all six theme × mode blocks (text 4.5:1, icons and graphics 3:1); the landing-hero exception went with the old landing page (RD-6). Phase 2 is done (plan 52-4): every screen reads tokens, and `rd2Tokens.test.ts` keeps hex colours and `isDark` colour ternaries out of the whole `src/app` tree.
- No flash: `AppearanceSync` writes a non-secret `gid_appearance=<theme>.<mode>` cookie; the root layout reads it with `cookies()` and renders the `<html>` attributes on the server, and a tiny inline script resolves System from `prefers-color-scheme` before first paint. Reading the cookie makes every page dynamic. Logout clears the cookie; login sets it from the BE's `data.appearance` (RD-3), so a fresh browser's first page after login is already in the user's mode (and theme, once it is enabled). Each theme brings its own loader mark (`ThemeLoaderMark`) and wordmark (`ThemeWordmark`); icons are inline SVG in `currentColor`, coloured by tokens.
- Fonts are self-hosted through `next/font` (`src/app/(frontend)/fonts.ts`).

## Design system, kit and shell (R1, plan 55-R1)
- Board 01's role tokens are the vocabulary in every theme block of `src/styles/theme-tokens.css`; the RD-1/RD-2 base tokens alias onto them and shadcn's variables map onto them. Tailwind exposes them under board 01's keys (`bg-surface`, `text-primary`, `bg-accent-fill`, …). Contrast for every board-01 pairing is a unit test.
- `components/ui/` is the kit (board 02). Screens move to it batch by batch (plan 54, R2–R6); in R1 only the shell, the toast and the task rows' done check use it.
- `components/shell/AppShell` is the one app frame (board 07), presentational so `/demo` can use it with no data hooks; `MainLayout` supplies the signed-in data. Breakpoints: 768 (`md:`) and 1200 (`desk:`).
- ARCH-04: `(routes)/layout.tsx` mounts `MainLayout` once for every signed-in page, so the shell (and the notification stream) stays across navigations. Failures stay contained at three levels: each Today card and Bulletin widget has its own boundary (`WidgetBoundary`, Next's `catchError`, reset in place); a page that throws shows `RouteError` inside the shell (`(routes)/error.tsx`, Try again uses Next 16's `retry`); a failing root layout shows `global-error.tsx`. `loading.tsx` shows the theme loader while a page's code loads. `notFound()` lands on `(frontend)/not-found.tsx` or the marketing one; an unmatched URL on `global-not-found.tsx`. Production messages never show the error text, only a server digest as a reference.
- Development-only pages use the `page.dev.tsx` extension, which `next.config.mjs` enables only for `next dev`.

## Projects, project page and focus sessions (R3, plan 55-R3b)
- `/projects` (board 08) reads one aggregate, `GET /projects/overview?tz=`; `/projects/[id]` (board 09) reads `GET /projects/:id/summary?tz=` plus the project's tasks (`getTasksByProj` over a fixed all-time window). Both keys live under the `projects` prefix, so task, project and focus-session events refresh them; the browser's IANA zone is part of the key. The view-project modal is gone: every project opens as a page.
- Focus sessions are client-recorded: the timer service queues a finished focus round in `localStorage` (`gid_focus_queue`), and a hook on every signed-in page flushes it to `POST /focus-sessions`. The server is idempotent on `clientId`, so the queue retries freely; the project comes from the task on the server. `/demo` never queues.

## Notifications and Settings (R4, plan 55-R4b)
- `/notifications` (board 10): one infinite query per filter (`qk.notificationsList(id, filter)` under the `notifications` prefix). Mark-read is optimistic in every list and refetches only the All list, so the Unread tab keeps a row read there until its next refetch. Row links come from `notificationHref`, which accepts the BE's `actionTarget` only when it is one of the FE's routes and rebuilds the href.
- `/profileSettings` (board 11): each section saves on its own; the Account form sends only the name and username (the password has its own route, `POST /users/me/password`). Preferences live at `GET|PATCH /users/me/preferences` (`qk.preferences`); the zone is synced from the device once per session in `MainLayout`.

## Marketing pages (RD-6, plan 58)
- **Route group:** `src/app/(frontend)/(marketing)/` serves `/` (the homepage, board 21) and `/pricing` (board 05's structure, one Free plan). The old Classic landing page (`src/app/page.tsx`) is gone, and with it A11Y-02's placeholder footer links.
- **Content:** `home.content.ts` is shaped like a Payload CMS page (Phase 7): `homeBlocks: HomeBlock[]`, a union discriminated on `blockType` (`hero`, `featureSplit`, `habitShowcase`, `featureIndex`, `steps`, `ctaBand`), the accent word as its own `headingEm` field, and the `header` and `footer` globals. `blocks/RenderBlocks.tsx` maps each type to a server component; an unknown type renders nothing, so content can run ahead of code.
- **Field notes, always:** the layout wraps the page in `<div data-theme="field" data-mode="light" class="mk-root">`, so the visitor's appearance cookie never applies here (`ENABLED_THEMES` is unchanged for signed-in users). An inline script right after the wrapper's opening tag (`MK_MODE_SCRIPT`, built from the tested `applyDeviceMode`) sets `data-mode` from `prefers-color-scheme` before first paint; `ModeSync` follows later OS changes. `html:has(.mk-root[data-mode=…])` paints the html background so overscroll matches. Marketing-only tokens (`--mk-sun*`, `--mk-panel*`) live in `(marketing)/marketing.css`, scoped to `.mk-root`, and are covered by `themeContrast.test.ts`.
- **Client JS:** static blocks and the HTML previews are server components. The client islands are `MarketingMenu` (the kit `Sheet` from the right, below 1200), `StickyCtaBar` (below 768, `/` only, an `IntersectionObserver` on the hero CTAs and the ctaBand; pure rule `stickyVisible`), `WarmUp` (UX-03 `warmUp()`) and `ModeSync`. Each page renders `MarketingHeader` with its own `current` path, so `aria-current` needs no client JS.
- **Proxy:** `/` stays in the public branch (a signed-in visitor goes to `/dashboard`); `/pricing` and the metadata routes are `openRoutes`.
- **SEO:** the root layout's `metadataBase` is `siteUrl()` (`src/lib/siteUrl.ts`: `NEXT_PUBLIC_SITE_URL` when it is an http(s) URL, else the production domain). `src/app/robots.ts` and `sitemap.ts` read `src/lib/seoRoutes.ts` (allow `/`, `/pricing`, `/demo`; disallow the app and `/api/`; sitemap `/`, `/pricing`). `src/app/opengraph-image.tsx` (at the root: inside a route group Next would hash-suffix its URL) renders board 03 in Field notes with `next/og`; its fonts are TTF files in `(marketing)/og-fonts/` (satori cannot read WOFF2), never fetched. `next.config.mjs` sets `htmlLimitedBots: /.*/`: Next 15 otherwise streams metadata into `<body>` for clients it doesn't list as bots, and tools such as Lighthouse then miss the description.


## Developer portfolio (DEV-01c, plan 60)
- **Route group:** `src/app/(frontend)/(developer)/developer/` serves `/developer` and `/developer/projects/[slug]` in its own layout: no app shell, no marketing layout. Feature code lives in `src/features/developer/` (the first `src/features/` folder): types, content, `getDeveloperData()`, the Bento components and `bento.css`.
- **Its own look:** light only. Every colour is a `--b-*` token in `bento.css`, scoped to `.bento-root`, which ignores `<html data-theme data-mode>` and paints its own background. Space Grotesk and Inter load through `next/font/google` in this layout only. A test checks that every rule is scoped and no app token is read.
- **Layout as data:** `content/layout.ts` (`profileLayout`) lists the tiles with their spans; `resolveProfileTiles` drops a tile with no data (a closed status, a draft or missing project, empty groups). Source order is the placement and the tab order at every width (no CSS `order`); the mobile board's shorter copy is rendered beside the long copy and toggled at 760px with `display: none`. The case study drops absent tiles and widens the rest of their row (`fillRow`), so the grid has no holes.
- **Rendering:** the root layout reads `cookies()`, so these pages render on request like every route; `generateStaticParams` + `dynamicParams = false` limit the slugs to published projects. Client islands: `PillNav` (scroll spy) and `CopyEmailButton`; the load fade and hover lift are CSS and stop under reduced motion.
- **Proxy and SEO:** `/developer` is an `openRoutes` prefix; robots allows it; the sitemap lists `/developer` and each published case study.

## CMS (CMS-01, plan 62)
- **Two root layouts:** `src/app/(frontend)/layout.tsx` (the site) and `src/app/(payload)/layout.tsx` (Payload admin). The move changed no URL.
- **Read path:** async pages → `src/cms/load.ts` → Payload Local API (`overrideAccess`, published only) → pure mappers (`src/cms/map/`) → the same views as before. Wrapped in `unstable_cache` (tags `cms-home`, `cms-developer`; UPD-01 `cms:releases` + `cms:updates-page` for `/updates`) and React `cache`. `/updates` reads every published release in one cached call; "Show older" is a server action that slices that same cached list. Off / error / 3 s timeout / build phase → `CODE_HOME` / `CODE_DEVELOPER`, one log line.
- **Write path:** editors at `/admin` → Payload REST `/cms-api` → Postgres (`DATABASE_URI_CMS`, separate from the BE's) → `afterChange` hooks → `revalidateTag(tag, { expire: 0 })` + `revalidatePath` on publish or unpublish.
- **Preview:** `/cms-preview` checks the editor session and a same-site path, enables draft mode, redirects; draft reads skip the cache; `PreviewRefresh` listens for Payload's postMessage.
- **Security:** editors-only access on every collection and global, GraphQL off, `/admin` framed only by itself, editor cookies `gid-cms-*` (Lax, Secure in production, 2 h), login lockout, first-user routes 404 in production, the proxy 404s every CMS route while off. Migrations run via `prodMigrations`; the build never connects. A read that passes the 3 s limit keeps running after the response (`after()`, OPS-10), so the migrations and the cache fill finish. Functions run in `sin1`, next to Neon and Render (`vercel.json`).
- **CMS down:** pages fall back as above; `/admin` shows a fixed "unavailable" line and `/cms-api` answers 503, each after one `payloadReady()` check; Payload's own connection error output is suppressed so no log names the database host.
- **Media:** Vercel Blob (`BLOB_READ_WRITE_TOKEN`), or `./media` locally via `/cms-media/[file]`.

## Deployment
Vercel builds with the pinned pnpm version from `package.json`, on Node 22.x (Next 16 needs Node ≥ 20.9). Production builds use webpack (`next build --webpack`; Turbopack builds regress `/developer` mobile LCP), `next dev` uses Turbopack. Lint is `eslint .` (flat `eslint.config.mjs`), not part of `next build`. `JWT_SECRET` must be set for Preview and Production, or the proxy refuses to start. The Dockerfile builds the same app on Node 22 for local or container use.
