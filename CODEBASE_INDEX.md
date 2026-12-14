# Codebase Index — Frontend

One line per significant source file. Paths are relative to the repo root.

## Pages (`src/app/`)
- `src/app/(frontend)/layout.tsx` — root layout (async server component): reads the `gid_appearance` cookie and renders `<html data-theme data-mode data-pref>` plus the `next/font` variables and the inline no-flash script; wraps children in `FormProvider` → `AppearanceSync` → `QueryProvider` (RD-1)
- `src/app/(frontend)/fonts.ts` — `next/font/google`: Lato (300–900) and Rancho preloaded; Poppins, Instrument Serif and Manrope as variables, not preloaded (RD-1)
- `src/app/(frontend)/(marketing)/` — RD-6 marketing pages (plan 58): `layout.tsx` (Field notes wrapper + `MK_MODE_SCRIPT`, `ModeSync`, `WarmUp`, footer, sticky bar), `page.tsx` (`/`, metadata), `pricing/page.tsx` + `pricing/pricing.content.ts` (`/pricing`), `home.content.ts` (Payload-shaped `homeBlocks`, `header`, `footer`), `mkClasses.ts` (`MK` class strings), `parts.tsx` (`withEm`, `Icon`, `CtaLink`, `LogoMark`), `modeScript.ts` (`applyDeviceMode`, `MK_MODE_SCRIPT`), `seo.ts` (`OG_IMAGE`, `OG_ALT`), `marketing.css` (`--mk-*` tokens), `og-fonts/` (the OG image's TTFs + `OFL.txt`); `blocks/` (`Hero`, `FeatureSplit`, `HabitShowcase`, `FeatureIndex`, `Steps`, `CtaBand`, `RenderBlocks`; `visuals/TodaysWinsPreview`, `winsSample.ts`, `DayWrapCard`, `MonthCalendarCard`); `globals/` (`MarketingHeader`, `MarketingMenu`, `MarketingFooter`, `StickyCtaBar`, `stickyVisible.ts`, `ModeSync`, `WarmUp`); tests in `__tests__/marketing.test.ts`
- `src/app/(frontend)/(marketing)/updates/` — UPD-01 release history: `page.tsx` (`/updates`), `[version]/page.tsx` (`/updates/x.y.z`, `dynamicParams = true`, 404 for unknown or draft), `actions.ts` (`loadOlderReleases` server action), `_components/` (`UpdatesPage`, client `UpdatesBody` with the type filter, version rail and Show older, `ReleaseEntry`, `ChangeRow`/`ChangeGroups`, `CopyLinkButton`/`UpdatesAnnouncer`, `parts` (`TypeTag`, `ReleaseTypeBadge`, icons))
- `src/features/updates/` — UPD-01 feature code: `types.ts`, `labels.ts`, `select.ts` (sorting, grouping, filter, paging, paths), `content/releases.ts` (code release history v1.0.0–v1.8.0 and page defaults); tests in `__tests__/updates.test.ts`
- `src/app/(frontend)/(developer)/developer/` — DEV-01c portfolio routes (plan 60, Bento): `layout.tsx` (Space Grotesk + Inter via `next/font/google`, `.bento-root`, skip link), `page.tsx` (`/developer`, metadata), `projects/[slug]/page.tsx` (case study, `generateStaticParams` from published projects, `dynamicParams = false`), `not-found.tsx` ("That project isn't here.")
- `src/features/developer/` — DEV-01c feature code: `types.ts` (Payload-shaped content types + Bento layout types, `*Short` mobile fields), `getDeveloperData.ts` (`getDeveloperData(source?)` filters drafts and sorts; DEV-02 `screenImages`/`phoneImages`/`tileMedia` (tile = first screen or up to three phones, `caseOnly` skipped); `resolveProfileTiles`, `caseStudyTiles`/`fillRow` (no holes), `siblingOf`, `formatRange`, `publishedProjectSlugs`), `spy.ts` (`pickActive` scroll spy, `copyEmail`), `bento.css` (`--b-*` tokens scoped to `.bento-root`), `content/` (`profile`, `experiences`, `projects` (two drafts), `skills`, `education`, `learning`, `layout` (`profileLayout`), `copy`), `components/bento/` (`BentoGrid`/`Tile`/`Short`/`cx`, `PillNav`, `HeroTile`, `StatusTile`, `StackTile`, `ToolboxTile`, `SkillList`, `ProjectTile`/`ProjectLinks`, `ExperienceTile`, `EducationTile`, `LearningTile`, `ContactTile`, `CopyEmailButton`, `Chip`, `PhoneShot`/`ScreenShot`/`ScreenFigure` (DEV-02 case-study gallery frame with caption), `ProfileView`, `CaseStudy`/`CaseTopBar`/`RichText`); tests in `__tests__/` (`developerData.test.ts`, `bento.test.ts`, made-up `fakeContent.ts`) and `src/__tests__/middlewareDeveloper.test.ts`
- `public/developer/get-it-done/` (8 desktop screens 2880×1800 + `mobile-today` 1170×2532) and `public/developer/stash-it/` (4 phones 1080×2340), webp q90 (DEV-03, plan 67; budget 350 KB desktop, 250 KB phone, q86 floor) — portfolio screenshots, referenced by `content/projects.ts` and the CMS `staticSrc` rows. `scripts/capture-portfolio.mjs` re-captures them (installed Chrome over CDP + `sharp`; throwaway profile; production `/` and `/demo`, local `/dev/*`, and the Stash It designer boards via a local board server; desktop at 2×, phones at 3×; `--only`, `--blobs`, `--local-token`, `--preview`, `--masters`, `--from-masters`) and writes lossless PNG masters `<project>-<shot>.png` to `../design/portfolio-shots/` (outside the repo). `src/features/developer/imageSizes.ts` — `SHOT_QUALITY` (90, listed in `next.config.mjs` `images.qualities`), `SHOT_SIZES` (the measured CSS widths) and `PHONE_CSS_WIDTH`
- `src/app/opengraph-image.tsx` — RD-6 OG image (board 03 in Field notes, `next/og`, `/opengraph-image`)
- `src/app/robots.ts`, `src/app/sitemap.ts` — RD-6 metadata routes from `src/lib/seoRoutes.ts`; `src/lib/siteUrl.ts` — `siteUrl()` for `metadataBase`; tests in `src/lib/__tests__/seoRoutes.test.ts`, `src/__tests__/middlewareMarketing.test.ts`
- `src/app/(frontend)/(auth)/login/page.tsx` — login page (R2, board 06): `AuthLayout` + `LoginForm`, `warmUp()`, `resumeConsentIfSignedIn()`
- `src/app/(frontend)/(auth)/signup/page.tsx` — signup page (R2): `AuthLayout` + `SignupForm`, then today's "Congratulations!" state and the redirect
- `src/app/(frontend)/(auth)/forgot-password/page.tsx` — FEAT-12 + FEAT-02: server component; reads `emailEnabled` (`readEmailResetEnabled`) and renders `ForgotPasswordTabs` (email link + recovery code, `?method=`), or only `RecoveryResetView` when email is off; redirects to `/login` only if `PASSWORD_RESET_ENABLED` is off
- `src/app/(frontend)/(auth)/reset-password/page.tsx` — FEAT-02: the email link's page (`ResetPasswordView`), metadata `referrer: no-referrer` and `robots` noindex; an `openRoutes` entry
- `src/app/(frontend)/(routes)/dashboard/page.tsx` — dashboard: `<MainLayout><DashboardView/></MainLayout>` only
- `src/app/(frontend)/(routes)/projects/page.tsx` — projects: `<MainLayout><ProjectsView/></MainLayout>` only
- `src/app/(frontend)/(routes)/notifications/page.tsx` — wraps `components/notifications/NotificationsView` (R4, board 10) in `MainLayout`
- `src/app/(frontend)/(routes)/profileSettings/page.tsx` — wraps `components/settings/SettingsView` (R4, board 11) in `MainLayout`
- `src/app/(frontend)/(routes)/month/page.tsx` — RD-5 "My month": wraps `components/month/MonthReviewView` (board 19) in `MainLayout` and `Suspense` (`?month=`)
- `src/app/(frontend)/dev/r5/` — dev only (`page.dev.tsx`, `R5Preview.tsx`): board 14's task creator frames with the board's data (`?page=kit|empty|recurring|errors`; `CalendarTodayContext` pins today to 16 Nov 2026)
- `src/app/(frontend)/dev/r4/` — dev only (`page.dev.tsx`): boards 10 and 11 with the boards' data on an in-browser transport (`?page=notifications|settings`)
- `src/app/(frontend)/oauth/layout.tsx`, `oauth/authorize/page.tsx` — FEAT-07d OAuth consent page (no sidebar, noindex); the body is `components/oauth/ConsentView.tsx`

## Proxy and BFF
- `src/proxy.ts` — NEXT-16: Next 16's Proxy (formerly `middleware.ts`, export `proxy`, Node runtime). open routes first (`isOpenRoute`), then the public-route allowlist, `jwtVerify`, proactive and expired-token refresh. Its `config.matcher` skips `public/` files by extension; `src/__tests__/middlewareMatcher.test.ts` pins which paths run it
- `src/__tests__/proxyRefresh.test.ts` — NEXT-16: the proxy's silent refresh (expired or missing access token, proactive refresh, no refresh for a prefetch, waking vs rejected backend) through the real `proxy` with only `refreshWithBackend` stubbed
- `src/app/api/auth/session.ts` — edge-safe shared session helpers: `BACKEND_COLD_START_MS` (55 s, UX-03), `refreshWithBackend` (ok / invalid / unavailable; `timeoutMs`, 10 s for the proxy), `setSessionCookies`, `clearSessionCookies`, `revokeWithBackend`, `backendAuthHeaders`, `isSameOrigin`
- `src/app/api/auth/refresh/route.ts` — `POST /api/auth/refresh`, client-side silent refresh (never clears cookies)
- `src/app/api/auth/signup/route.ts` (+ `payload.ts`) — BFF signup, forwards the attested client IP to BE `/user/create`
- `src/app/api/auth/password-reset/` — FEAT-02 BFF: `request/route.ts` (forwards `email`), `confirm/route.ts` (forwards `token`, `newPassword`), shared `forward.ts` (attested client IP, status and `Retry-After` pass through, never logs the body) and `payload.ts`; `status.ts` `readEmailResetEnabled()` for the forgot page (60 s memo, off when the BE is unreachable); tests in `api/auth/__tests__/passwordReset.test.ts`
- `src/app/api/auth/recover/route.ts` (+ `payload.ts`) — FEAT-12 BFF password reset with a recovery code, forwards the three fields and the attested client IP to BE `/auth/recover`; tests in `api/auth/__tests__/recover.test.ts`
- `src/app/api/auth/login/route.ts` — BFF login, sets httpOnly refresh cookie and readable access cookie
- `src/app/api/auth/logout/route.ts` — BFF logout, revokes the token family on the BE, clears cookies
- `src/app/api/auth/__tests__/coldStart.test.ts` — UX-03: the 55 s constant and `maxDuration = 60` in the login, signup, refresh and decision routes
- `src/app/api/oauth/decision/route.ts` (+ `payload.ts`: `buildDecisionBody`, `bearerToken`, `toDecisionResponse`) — FEAT-07d consent decision BFF, same-origin only, forwards to BE `POST /oauth/authorize`

## Browser API client (`src/lib/`)
- `apiClient.ts` — `apiClient()` never throws, returns `ApiResult<T>`; `apiPath`, `isUserFacing`, `describeFailure`
- `apiTransport.ts` — `installApiTransport(transport) → release`, `getActiveApiTransport()`: optional seam that replaces the network (one owner, ownership-checked idempotent release); used only by the demo
- `openRoutes.ts` — `openRoutes = ["/demo", "/pricing", "/robots.txt", "/sitemap.xml", "/opengraph-image"]`, pure `isOpenRoute(pathname)` used by the proxy
- `resumeConsent.ts` — FEAT-07d `resumeConsentIfSignedIn()`: the login page continues a signed-in user to the consent page after a cross-site arrival (SameSite=Strict cookies were not sent)
- `passwordReset.ts` — R2 flags: `PASSWORD_RESET_ENABLED` (on since FEAT-12: recovery codes) and `LEGAL_LINKS` (null until real Terms/Privacy pages)
- `emailReset.ts` — FEAT-02 pure rules and copy: the forgot page's tab (`resetMethodOf`, `resetMethodHref`), `sendOutcomeOf` (503 → code tab), `/reset-password`'s `resetTokenFromHash` / `consumeResetToken` (read the fragment, then `history.replaceState`), the form's validation, `EMAIL_RESET_SUCCESS_HREF` and `confirmFailureOf`
- `recoveryCodes.ts` — FEAT-12 pure rules: code normalising (`normalizeRecoveryCode`, `formatRecoveryCode`, `isRecoveryCode`), the reset form's validation and body, `recoverySuccessHref`, log in's `resetNoticeText`, the Settings status line and download text, the dialog reducer (`canCloseRecoveryDialog`), the dashboard nudge (`gid:recovery-nudge-dismissed`), and the copy
- `query/recoveryCodes.ts` — FEAT-12 `useRecoveryCodes` (the count; disabled while a demo transport is installed) and `useCreateRecoveryCodes` (`gcTime: 0`, writes nothing to the cache)
- `safeNext.ts` — FEAT-07d `safeNext` (only the consent page may be a post-login target), `loginPathFor` (proxy), `withNext`, `currentNext`
- `oauthConsent.ts` — FEAT-07d `readAuthorizeParams`, `isSafeRedirectTarget`, `isLoopbackHost`, `isFatalConsentFailure`, `consentPathOf`
- `__tests__/safeNext.test.ts`, `oauthConsent.test.ts`, `oauthGrants.test.ts`, `resumeConsent.test.ts` — FEAT-07d; the `oauth-*.json` fixtures are FE-only, captured from a local BE (the BE exports none)
- `__tests__/` — `apiClient` characterization and transport tests (`apiClient.test.ts`, `apiTransport.test.ts`), `openRoutes.test.ts`
- `clientSession.ts` — `refreshSession()` (in-tab singleton + Web Lock `gid-session`, waits `REFRESH_WAIT_MS` 60 s, reports a slow refresh), `expireSession()`
- `serverWake.ts` — UX-03 cold start: pure `createServerWake(deps)` core (`reportSlow`, `reportUnreachable`, `retry`, `warmUp`, `onAwake`, snapshot `state`/`since`/`wokeAt`/`gaveUp`), `healthUrlFrom`, and the browser instance `serverWake`; `serverWakeView.ts` — `bannerPhase`, `formatElapsed`, `showWaitingForServer`; `useServerWake.ts` (`useSyncExternalStore`); `useTicker.ts` (`useTicker`, `useNextFrame`)
- `__tests__/serverWake.test.ts`, `serverWakeView.test.ts`, `apiClientWake.test.ts`, `clientSessionWake.test.ts` — UX-03

## Demo infrastructure (`src/app/(frontend)/demo/`, DEMO-01a; no page or UI yet)
- `fake/settings.ts` (R4) — the demo's notifications (board 10's seven rows) and preferences; the password and delete routes answer "Not in the demo."
- `runtime.ts` — `createDemoRuntime({clock}) → { store, transport, queryClient, reset(), start(), stop() }`, framework-free; its `QueryClient` is never registered with `registerQueryClient`
- `fake/clock.ts`, `seed.ts` (relative to `clock.now()`, id `demo-user`, `demo@example.invalid`), `store.ts` (instance state, `generation`, `retire()`), `crud.ts` (validates with the real request schemas), `analytics.ts` (demo-only simplified rules), `router.ts` (15 routes by method + anchored path, 501 otherwise, optional hit log)
- `DemoRuntimeBoundary.tsx` (one runtime per mount, inner `FormProvider` + `DemoIdentity` + the demo's own `QueryClientProvider`), `DemoLayout.tsx` (banner, Reset, Sign up / Log in, no protected links), `DemoBody.tsx` (re-exports `components/dashboard/DashboardView`), `page.tsx` (`/demo`), `demoUser.ts`
- `__tests__/` — `fake.test.ts` (seed invariants, schema conformance, semantics, router), `runtime.test.ts` (lifecycle, isolation, concurrency, reset), `endpoints.test.ts` (D8 drift guard over `specs.ts`, `taskRequests.ts`, `projectsRequests.ts`)

## Query layer (`src/lib/query/`)
- `preferences.ts` (R4) — `usePreferences`, `useSetPreference` (optimistic per switch, compare-and-swap rollback), `useChangePassword`, `useDeleteAccount`, `useTimeZoneSync` (MainLayout, once per session)
- `client.ts` — `createQueryClient()` defaults, `clearQueryCache()` (called on logout/expiry); `../../app/providers/QueryProvider.tsx` mounts it
- `keys.ts` — `qk` key factories; `specs.ts` — key + request built from the same params; `window.ts` — 5-minute task window
- `queries.ts` — `useProfile`, `useProjects`, `useProject`, `useUpcomingTasks`, `useProjectTasks`, `useDashboardSummary`, `useCompletionTrend`, `useTaskDistribution`, `useStreak`, `useToday`, `useMonth`, `useLocalDate` (R6b: the local date, rolls over at local midnight), `useSessionUserId`, `useTaskWindow`
- `mutations.ts` — task, subtask, project and profile mutations; optimistic `setTaskStatusOptions` / `setSubTaskStatusOptions`; `useSetPomodoroStyle` (FEAT-10); `useSetAppearance` (RD-1)
- `appearance.ts` — RD-1 `setAppearanceOptions` (optimistic, one scope, sends only what changed: `theme` = mode, `appTheme` = theme), `createAppearanceSaveTracker` (compare-and-swap rollback), `appearanceUpdateBody`; tests in `__tests__/appearance.test.ts`
- `pomodoroStyle.ts` — FEAT-10 `setPomodoroStyleOptions` (optimistic, one scope) and the pure `createStyleSaveTracker` (compare-and-swap rollback); tests in `__tests__/pomodoro-style.test.ts`
- `loadState.ts` — `loadStateOf()` (loading / error / empty / ready); `emptiness.ts` — per-resource empty rules; `keys.ts` also has `resourceOf()` (log labels)
- `../../app/components/LoadError.tsx` — the shared retryable error block and `useRecoveryFocus`; shows a text-free skeleton instead while the BE wakes (UX-03)
- `wake.ts` — UX-03 `refetchErroredQueries(client)` (active queries in error only) and `connectServerWake(client)`; tested in `__tests__/wake.test.ts`
- `invalidation.ts` — event to prefixes matrix and the burst gate; `optimistic.ts` — pure status patches; `unwrap.ts` — `ApiError`, `must`, `unwrap`, `settled`, `isCancellation`
- `__tests__/` — window, key/request, cancellation, cache behavior, optimistic and status mutation tests

## Request helpers (`src/app/api/`)
All return `ApiResult<T>`; callers check `result.ok`.
- `userRequests.ts` — `createUser`, `getUser`, `updateUser`
- `projectsRequests.ts` — project create, list, get, update, delete
- `taskRequests.ts` — task and subtask CRUD, status updates, dashboard, trend, distribution, streak, today, month, RD-5 review month (R6b: every analytics call sends the browser `tz`)
- `paths.ts` — pure path builders for the status routes; `contracts/__tests__/routes.test.ts` checks them against the vendored contract `routes`

## Components (`src/app/components/`)
- `ServerWakeBanner.tsx` — UX-03 "Waking up the server" banner in `MainLayout` (states A–D); `WakeIcon.tsx` — the sleeping-moon circle; `auth/WakeHint.tsx` — the login/signup hint after 5 s pending
Auth (`auth/`)
- `AuthLayout.tsx` (R2, board 06) — the auth frame: header (logo tile + `ThemeWordmark place="auth"`, the "New here? / Have an account?" line from 768), the 440 form column (`main`), the ≥ 1200 side panel ("Example daily summary"), no footer; exports `AuthTitle`, `AuthAltLine`, `AUTH_TEXT_LINK`, `AUTH_INLINE_LINK`, `AUTH_SMALL`
- `authCopy.ts` — board 06's copy word for word and the pure rules: `loginAlertFor` (401 → wrong-credentials sentence, BUG-08 lockout text, else today's), `wrongCredentialsParts`, `passwordHint` (live "N characters. Long enough."), `SIGNUP_FIELDS`, `showTermsLine`; tests in `auth/__tests__/authCopy.test.ts`
- `authHooks.ts` — `useNextAwareHref` (log in / sign up links keep a validated `next`), `useFocusFirstInvalid`, `useFocusOnFailure`
- `PasswordField.tsx` — the kit input with the show/hide password icon button and an optional label-row link
- `LoginForm.tsx` — login form ("Email" label, still takes a username), posts to `/api/auth/login`; the alert gets focus on failure
- `SignupForm.tsx` — signup form (name, today's username, email, password; no confirm field), creates the user then logs in through `/api/auth/login`
- `ForgotPasswordView.tsx` — board 06's email reset form (sent state: success alert, "Send the link again"); FEAT-02's "Email me a link" tab, with `onSend` returning a `SendOutcome` (sent, error sentence, or unavailable)
- `ForgotPasswordTabs.tsx` — FEAT-02 `/forgot-password` with email on: the tabs "Email me a link" / "Use a recovery code" (`?method=`), the real send (`sendResetEmail`), a 503 → the code tab with "Email reset isn't available right now."; with email off only `RecoveryResetView`
- `ResetPasswordView.tsx` — FEAT-02 `/reset-password`: reads and clears `#token`, the no-token state, "Set a new password" (new + confirm, signup's rule), success → `/login?reset=1`, a 400 adds "Ask for a new link"
- `RecoveryResetView.tsx` — FEAT-12 `/forgot-password`: username or email, recovery code, new password (signup's rule and hint), confirmation; posts to `/api/auth/recover`, success goes to `/login?reset=1&left=N`

Modals (`modals/`)
- `taskModal.tsx` — create and edit tasks and subtasks
- `projectModal.tsx` — create and edit projects
- `viewProject.tsx` — project detail view
- `pomodoro.tsx` — the Pomodoro dialog (default export `PomodoroModal`): picks `DialTimer` / `TicketTimer` / `HorizonTimer` by `pomodoroStyleOf(userData)` and shows the switch-type confirm (FEAT-10)
- `confirmation.tsx` — confirmation dialog

Layout and navigation
- `MainLayout.tsx` — every signed-in page's layout: feeds the R1 shell (profile, notification stream, unread counts, wake banner, Pomodoro mini)
- `shell/AppShell.tsx` — R1 board 07 shell, presentational (also `/demo`): 248 px sidebar ≥ 1200, 76 px rail 768–1199, top bar with bell and account menu, sheet below 768, content max 1040; `shell/shellNav.ts` — nav entries (Today, Projects, Notifications, Settings), `bellLabel`, `countLabelFor`, `shellLayoutAt`, `SHELL_CLASSES` (scroll box `relative`, BUG-06); `shell/LogoTile.tsx`; `shell/ShellPomodoro.tsx` — the Pomodoro mini and dialog in the top bar; tests in `shell/__tests__/shell.test.ts`, `__tests__/bug05.test.ts`, `__tests__/bug06.test.ts`
- `ui/` — R1 board 02 kit: `button.tsx`, `field.tsx` (`TextField`, `Input`, `FieldHint`, `controlClasses`), `select.tsx`, `display.tsx` (`InlineAlert`, `Card`, `Badge`, `Avatar`, `ProgressBar`, `DailySegments`, `EmptyState`), `controls.tsx` (`Tabs`, `NavItem`, `isActivePath`, `Switch`, `RadioCards`), `overlay.tsx` (`Dialog`, `ConfirmDialog`, `Sheet`), `toast.tsx` (`ToastView`, `TOAST_REGION_CLASSES`), `DoneCheck.tsx` + `doneMoment.ts` (the done moment); tests in `ui/__tests__/`
- `src/app/(frontend)/dev/kit/` — `/dev/kit` gallery (`page.dev.tsx`, development only; `KitGallery.tsx`)
- `src/app/(frontend)/dev/auth/` — `/dev/auth?page=login|signup|forgot|forgot-email|reset` (`page.dev.tsx`, development only; `AuthPreview.tsx`): the auth pages in board 06's drawn states (`forgot` = the FEAT-02 tabs, `&method=code`, `&sent=1`, `&unavailable=1`, `&email=off`; `reset` = `/reset-password`, `&state=notoken|error`), `&reset=1` shows the reset links, `&left=N` log in's success alert after a reset, `&state=empty`
- `src/lib/logOut.ts` — `logOutAndLeave()` (account menu and Settings)
- `tasks/TaskDeleteConfirm.tsx`, `tasks/deleteConfirmState.ts` — BUG-05 "Delete this task?" (pure request/confirm/cancel and copy); tests in `components/__tests__/bug05.test.ts`
- `DashboardSearch.tsx` — expandable search box with its own state, so typing does not re-render the dashboard page (it filters nothing yet)

Dashboard and data display
- `taskItem.tsx` — task row with status and subtasks
- `notifications/` (R4, board 10) — `NotificationsView` (tabs in `?tab=`, day groups, infinite scroll, Clear all), `NotificationRow` (link only to the FE's own routes, else a button), `notificationCopy.ts` (copy, icons, `groupNotifications`, tab helpers)
- `settings/` (R4, board 11) — `SettingsView`, `SettingsSection` (`section.set` layout), `AccountSection`, `AppearanceSection` (board 20 theme cards, board 11 Mode cards, the 17D picker), `NotificationPrefsSection` (switches + Timer sound), `PasswordSection` (+ `ChangePasswordDialog`), `RecoveryCodesSection` (+ `RecoveryCodesDialog`, FEAT-12), `DeleteAccountSection` (+ `DeleteAccountDialog`), `settingsCopy.ts`
- `chat/` (FEAT-05): `ChatPanel.tsx` (side panel: `role="log"` message list, load older, composer, delete), `MembersDialog.tsx` (owner: list, add by username, remove), (R3: "Shared with me", Members, Chat and Leave moved to the project page), `UnreadBadge.tsx` (FEAT-08 unread count with an accessible name)
- `src/lib/chatSocket.ts`, `useChatRoom.ts` — the managed chat WebSocket (one per tab) and the hook that keeps a project's message cache live; `src/lib/query/chat.ts` (members, shared projects, messages, the four mutations), `chatCache.ts` (pure message-cache helpers), `chatUnread.ts` (FEAT-08 pure unread helpers: `formatUnread`, `selectUnread`, optimistic clear/restore); `chat.ts` also holds `useChatUnread`, `useMarkChatRead`, `useMarkChatReadWhileOpen` and the per-tab open-chats store; `src/app/api/chatRequests.ts`
- `apiTokens/` (FEAT-07): `ApiTokensSection.tsx` (Profile's "Connect an AI assistant": server URL, token table, create and revoke), `CreateTokenDialog.tsx`, `TokenCreatedDialog.tsx` (the secret once, with setup snippets), `RevokeTokenDialog.tsx`, `TokenDialogShell.tsx` (their shared dialog frame), `CopyButton.tsx` (clipboard, "Copied" in a live region, selects the text if the clipboard fails), `tokenCopy.ts` (pure labels, dates, expiry choices, fixed error copy)
- `apiTokens/ConnectedAppsList.tsx`, `DisconnectAppDialog.tsx` (FEAT-07d) — Profile's "Connected apps" list and its confirm dialog; `tokenCopy.ts` also holds the connector steps and the wake-up copy
- `oauth/ConsentView.tsx` (FEAT-07d) — the consent screen, the invalid-request page and the loading/retry states; `src/lib/query/oauth.ts` — `useOAuthCheck`, `useOAuthDecision`, `useOAuthGrants`, `useRevokeOAuthGrant`; `src/app/api/oauthRequests.ts`
- `src/lib/mcpSetup.ts` — pure MCP setup builders (`mcpServerUrl`, `claudeCodeCommand`, `cursorConfig`); `src/lib/query/apiTokens.ts` — token list, create (never caches the secret) and optimistic revoke; `src/app/api/tokensRequests.ts`; tests in `src/lib/__tests__/apiTokens.test.ts`
- `src/lib/notificationStream.ts`, `useNotificationStream.ts` — the managed SSE stream; `notificationRoutes.ts` — action-route allowlist; `relativeTime.ts`; `src/lib/query/notifications.ts`, `notificationsOptimistic.ts` — list, read-state and clear hooks; `src/app/api/notificationsRequests.ts`

Inputs and small UI
- `inputBox.tsx`, `dropdown.tsx`, `datePicker.tsx`, `datePickerWithTime.tsx`, `weekdaySelector.tsx` — form controls (R5, board 14: kit fields; `dropdown.tsx` exports `FieldSelect` on Radix Select, `datePicker.tsx` the `CalendarField` popover and `CalendarTodayContext`)
- `src/app/components/fields/` — R5 pure rules: `fieldRules.ts` (field classes, "(optional)", priority flags, option marks and groups, weekday toggles), `calendar.ts` (Monday-first month grid, time parsing, local-midnight days), `taskDialog.ts` (dialog copy, field order and first invalid field, dialog and sheet classes); tests in `__tests__/taskCreator.test.ts`
- `toast.tsx` — feedback
- `loader.tsx` — `LoadingPage` (UX-04; reads the theme), `LoaderView` (pure, theme prop) and `ThemeLoaderMark` (RD-3: Classic's arc tile, Calm's ripple disc, Field notes' wordmark with a pen sweep), an overlay for a first load (`variant="page"`) or the mark alone (`variant="inline"`); `loaderClasses.ts` — its class strings, `CALM_LOADER`, `FIELD_LOADER` and `PAGE_IN_CLASS` (tested in `__tests__/loader.test.ts` with the Tailwind motion tokens)
- `brand/ThemeWordmark.tsx`, `brand/wordmarkClasses.ts` — RD-3 wordmark per theme and place (sidebar, drawer, auth, loader), accessible name "Get It Done"; tests in `__tests__/themeWordmark.test.ts`
- `icons/AppIcons.tsx` — RD-3 inline SVG icons in `currentColor` (navigation, stat cards, trash, check disc); tests in `__tests__/appIcons.test.ts`
- `ToastHost.tsx` — renders a page's toast from its controller with the kit `ToastView` (R1: bottom-right / bottom-centre, 5 s, pause on hover, Undo/Retry); `tasks/useTaskDone.ts` — the done moment in task rows (`TaskToastContext`, "Done. That's N today." + Undo)
- `PomodoroButton.tsx` — opens the Pomodoro dialog; shows the style's mini (`pomodoro/PomodoroMini`), play/pause and reset beside it
- (R4: the RD-1 Appearance card became `settings/AppearanceSection.tsx`)
- `src/app/components/recovery/RecoveryNudge.tsx` — FEAT-12 dashboard card for someone with no usable recovery codes ("Set up" → Settings, "Not now" for good on this device); mounted in the dashboard page's `notice` next to `NewLooksCard`, never in `/demo`
- `src/app/components/appearance/NewLooksCard.tsx` — RD-3 one-time dashboard card "New: pick a look" (passed to `DashboardView` as `notice`; shows while `ENABLED_THEMES.length > 1`, which is true since RD-3c); `src/lib/newLooks.ts` — its pure once-per-device rule (`takeNewLooksTurn`, `markNewLooksSeen`), tests in `src/lib/__tests__/newLooks.test.ts`, the Mode radio group (Light, Dark, System), the status line, and the Pomodoro picker
- `src/app/components/pomodoro/` (FEAT-10) — `usePomodoroController.ts` (all timer behaviour), `DialTimer.tsx`, `TicketTimer.tsx`, `HorizonTimer.tsx` (the three faces), `ModeRadios.tsx` (native radio group for the timer type), `PomodoroMini.tsx` (the button's mini), `PomodoroStylePicker.tsx` (Profile → Appearance), `geometry.ts` (dial wedge and ticks), `faceCopy.ts` (lines, fractions, next hint, captions), `faceClasses.ts` (colour roles); tests in `__tests__/faces.test.ts`
- `ChartDataTable.tsx` — screen-reader-only table (caption, columns, rows) that accompanies each chart
- `chartRows.ts` — pure row builders (`trendRows`, `distributionRows`) with vitest cases in `components/__tests__/chartRows.test.ts`

shadcn (`shadcn/`)
- `chart.tsx` — chart primitives (the R6b dashboard draws its own SVG)
- `dialog.tsx` — Radix Dialog wrapper used by every modal (role, title/description, focus trap, layered Esc, focus return to the opener)
- `button.tsx`, `card.tsx`, `calendar.tsx`, `popover.tsx`, `scroll-area.tsx`, `select.tsx`, `dropdown-menu.tsx` — primitives

## State, hooks, lib, utils
- `src/app/context/FormProvider.tsx` — shared form context
- `src/hooks/useTimer.ts` — timer hook
- `src/app/components/tasks/` — the one task editor (ARCH-01 PR B): `useTaskEditor.ts` (`open`/`close`/`submit`, own Formik form, the only writer of `selectedTaskData`), `TaskEditorDialog.tsx` (renders the unchanged `TaskModal`), `taskSaveOutcome.ts` (pure `outcomeOf`: failure keeps the modal open and the values), tests in `__tests__/`, `useTaskDelete.ts` (single and recurring delete, takes the page's toast and editor)
- `src/app/components/tasks/` FEAT-09 additions: `assignee.ts` (pure rules: options, visibility, the edit-save decision, chip and "in <project>" labels, `canDeleteTask`), `AssigneeSelect.tsx`, `AssigneeChip.tsx`; `src/lib/sharing.ts` (`SharingContext`, off in `/demo`); tests in `src/lib/__tests__/sharedTasks.test.ts`; FE-only fixtures `tasks-shared.json`, `notification-assignment.json`
- `src/app/components/dashboard/` — the layout-free dashboard body shared by `/dashboard` and `/demo` (ARCH-01 PR C): `DashboardView.tsx` (no props; toast, editor, loader, Pomodoro, recurring-delete dialog), `DashboardHeader.tsx`, `StatsRow.tsx`, `TaskBoard.tsx` (board 18 Recent Tasks), R6b (plan 55-R6b, board 18): `WinsStrip.tsx` ("Today's wins", brand-new state), `TrendCard.tsx`, `DistributionCard.tsx`, `StreakCard.tsx` ("Longest yet" ribbon, next milestone), `MonthCard.tsx` ("November so far", month nav, RD-5 link to `/month`), RD-5 (plan 57b, board 19): `WrapDialog.tsx` ("Wrap up the day", Move to tomorrow with Undo), pure `wrapCopy.ts`, `CardStatus.tsx` (card loading/error), pure `dashboardCopy.ts` (every board string), `monthGrid.ts`, `trendPath.ts`, `donut.ts`, `dashClasses.ts` (class strings on the `--dash-*` tokens), tests in `dashboard/__tests__/`; `useDashboardData.ts` (the queries and load states). A lint override blocks layout hooks, `MainLayout` and token reads here and in `tasks/`
- `src/app/components/projects/` — R3 (boards 08/09): `ProjectsView.tsx` (the list: header, tabs, week line, rows, empty state, "Shared with me"), `ProjectRow.tsx` (`ProjectRow`, `ProjectList`, type classes), `ProjectPageView.tsx` (`/projects/[id]`: breadcrumb, head and menus, summary row, Up next with `QuickAdd`, Done with Show more, dialogs), `ProjectTaskRows.tsx` (`OpenTaskRow`, `DoneTaskRow`), `ProjectAbout.tsx` (About aside, members, Open chat), `projectCopy.ts` / `projectPage.ts` (pure copy and rules), `ProjectEditorDialog.tsx` (renders `ProjectModal`, restyled with the kit in R3), `useProjectEditor.ts` (own Formik form for the project fields, `open(projectId?)`/`close`/`submit`/`remove`, one prefill per editing session), `projectPrefill.ts` (pure `shouldPrefill`, `projectFormValuesOf`), tests in `__tests__/`
- `src/hooks/presence.ts` (pure `createPresence`, `nextFirstLoad`, `nextPageIn`), `usePresence.ts` (`usePresence`, `useFirstLoad`, `usePageIn`) — the full-page loader's show/hide (UX-04); tests in `src/hooks/__tests__/presence.test.ts`
- `src/hooks/toastController.ts` (framework-independent, owns timers), `useToastController.ts` (one per page, disposed on unmount) — toast state; tests in `src/hooks/__tests__/`
- `src/lib/timerService.ts` — pomodoro timer state, persisted in `localStorage` key `pomodoroTimerState`; `completedFocusRounds` (0–4, FEAT-10; tests in `__tests__/timerRounds.test.ts`); R3 `linkedTask` (`linkTask`, `unlinkIfTask`) and the focus-round hook (tests in `__tests__/timerLink.test.ts`)
- `src/lib/focusQueue.ts` (R3 focus-session queue `gid_focus_queue`, flush rules), `useFocusQueueFlush.ts` (mounted in `MainLayout`), `timerDialog.ts` (open the shell's timer from a page), `whenLabel.ts` (boards' date words), `flashToast.ts` (a toast across one navigation); `src/app/api/focusRequests.ts`; `components/pomodoro/LinkedTaskLine.tsx`; kit `components/ui/menu.tsx`; tests `whenLabel.test.ts`, `focusQueue.test.ts`, `components/projects/__tests__/r3Projects.test.ts`, `contracts/__tests__/r3ProjectSchemas.test.ts`
- `src/lib/pomodoroStyle.ts` — `pomodoroStyleOf(user)` (dial by default), style names and hints, the picker status copy (FEAT-10)
- `src/lib/appearance.ts` — RD-1, pure: `AppTheme`/`Mode`, `appearanceOf(user)`, `resolveMode`, `ENABLED_THEMES` (all three since RD-3c, plan 59), `appearanceFromLogin` (the login response's appearance, for the cookie), `currentAppearance` (the one resolution rule: /demo, user, cookie, defaults), the `gid_appearance` cookie (`cookieValue`, `parseCookie`), `htmlAttributes`, the inline `noFlash` script (`NO_FLASH_SCRIPT`), the Appearance card's status copy, and the RD-2 dev theme preview resolver (`previewOverride`, `clearPreview`, `previewLabel`; null when `NODE_ENV` is production); tests in `__tests__/appearance.test.ts`, `__tests__/themePreview.test.ts` and `__tests__/noThemeChecks.test.ts` (no hand-written dark checks outside it)
- `src/lib/themePreview.ts` — RD-2 dev theme preview store (`getPreview`/`subscribePreview`/`endPreview`) read by `useAppearance()` and the chip; always null in a production build
- `src/app/components/ThemePreviewChip.tsx` — RD-2 "Preview: Calm · Dark ×" chip, bottom-left, development builds only (mounted by `AppearanceSync`)
- `src/hooks/useAppearance.ts` — `useAppearance()` → `{ theme, mode, resolvedMode, isDark }`, the only source of theme and mode for components; `AppearanceContext` (cookie + device setting)
- `src/app/components/AppearanceSync.tsx` — RD-1 provider in the root layout: the device setting (`useSyncExternalStore` on `prefers-color-scheme`), keeps `<html>` attributes and the cookie in step
- `src/styles/theme-tokens.css` — RD-1 theme tokens, 3 themes × light/dark (canvas boards 19–20), imported by `globals.css`; Tailwind `th-*` colours, `font-head`/`font-body`, `rounded-card`/`rounded-ctl` read them; contrast test in `src/styles/__tests__/themeContrast.test.ts`. RD-2 (52-1) adds component tokens whose Classic values are today's colours (text greys, `--edge`/`--edge-w`, priority, heat map, streak, chart `--chart-1..5`/`--chart-grid`/`--chart-axis`, Pomodoro `--brk*`/`--tick`/`--hz-*`, the `--acc-grad-*` button gradient) plus type tokens (`--f-title`, `--f-ui`, `--f-card`, `--w-title`, `--w-card`, `--r-board`); Tailwind names them `th-*`, `font-title`/`font-ui`/`font-card`, `rounded-board`, `shadow-pop`. RD-2 (52-2) adds the projects and chat tokens (`--txt-strong`/`--txt-body`/`--txt-done`, `--sep`/`--modal-edge`/`--row-edge`/`--row-bg`/`--field-bg`, `--overlay`, `--ico-x`/`--ico-edit*`, secondary buttons `--line-acc`/`--btn2-*`/`--ghost-*`, `--acc-ink`/`--acc-soft`/`--acc-grad2-*`/`--empty-title`, task dots and chips `--pend-dot`/`--done-dot`/`--done-chip-*`/`--date-chip-*`/`--vprio-*`, chat `--bubble-me(-ink)`/`--bubble-other(-ink)`), `--w-sub`/`--r-btn`/`--r-btn-lg`/`--r-pcard`, and the per-mode project tints `--pc-<colour>-a/b` (`rounded-btn`, `rounded-btn-lg`, `rounded-pcard`, `from-th-pc-a to-th-pc-b`). RD-2 (52-3) adds `--done-ink` (was `--txt-done`), `--wait-bar`, the toggle `--sw-on`/`--sw-off`/`--sw-knob`, toasts `--toast-bg`/`--toast-t`/`--toast-note`, `--dlg-note`, icons `--ico-date`/`--ico-close`/`--ico-check`, option dots `--dot-low`/`--dot-med`/`--dot-high`/`--dot-done`, status text `--ok-t` (`--err-t` became RD-3's `--danger-t`), notification cards `--ncard-bg`/`--ncard-t`/`--ncard-t2`, `--code-bg`, `--acc-t-light`, and the shadcn variables as HSL triplets per theme and mode. RD-3 (53b) adds `--danger-t`, `--warn-t`, `--badge-unread`/`--on-badge-unread`, `--streak-hot`/`--on-streak-hot`/`--streak-fire`, `--toast-{ok,err,warn,info}-{bg,line,t}`, `--tag-{ok,off,err}-{bg,t}`, `--due-{hot,warn}-{bg,t,b}`, `--unread-bar`, `--drawer-scrim`, `--stat-ico-{all,todo,proj,done,hand}`, `--check-fill`
- `src/lib/projectColors.ts` — RD-2 (52-2): `PROJECT_COLORS` (the ten project colour choices, data not theme, outside the grep gate), `projectTint`/`projectTintStyle` (points a card at its `--pc-<tint>-a/b`), `projectDotColor` (hex or the grey fallback); test `src/lib/__tests__/projectColors.test.ts`
- `src/app/components/__tests__/rd2Tokens.test.ts` — RD-2 grep gate (Phase 2 done, 52-4): the whole `src/app` tree except `demo/fake/seed.ts`, `(marketing)/blocks/visuals/winsSample.ts` and `opengraph-image.tsx` contains no hex colour and no `isDark ?` colour ternary, and no `dark:` utility is left in `src/app`
- `src/lib/timerPhase.ts` — `timerPhase()` (`idle | running | paused`) and `timerCopy()`: every Pomodoro label comes from the phase
- `src/lib/utils.ts` — shadcn class-name helper
- `src/lib/localDay.ts` — R6b, pure: `localDateIn(tz)`, `localMonthIn(tz)`, `msUntilNextLocalDay`, `shiftMonth`
- `src/lib/moveToTomorrow.ts` — RD-5, pure: the same local time one day later in a zone (DST-safe)
- `src/lib/todayPrompts.ts` — RD-5, pure: the evening prompt (`gid_wrap_prompt`) and month card rules, `pickPrompt`, the dev `?hour=` override
- `src/app/components/prompts/TodayPrompts.tsx` — RD-5: the evening prompt and the "first visit of the month" card on the signed-in Today (kit `Card`)
- `src/app/components/month/` — RD-5 "My month" (board 19): `MonthReviewView.tsx`, pure `monthReviewCopy.ts` (every string, title/subtitle/box labels, effort rows), `monthReviewGrid.ts` (Monday-first weeks, levels), `monthReviewRoute.ts` (`?month=` rules, hrefs); tests in `month/__tests__/`
- `src/lib/focusFallback.ts` — `focusFallback(ref)`: after a delete removes the focused opener, moves focus to a page heading
- `src/app/utils/utils.tsx` — `getAccessToken`, `parseJwt`, `base64UrlDecode`, week-range helper
- `src/app/utils/clientIp.ts` — `getClientIp(headers)`

## Interfaces (`src/app/interface/`)
- `I*.ts` — entity and response shapes (`IUser`, `IProject`, `ITask`, `ISubTask`, `INotification`, `IDashboardData`, `ITaskCompletionTrendData`, `ITaskDistribution`)
- `forms/` — form value and error types (`ITaskFormValues` etc. re-export `contracts/forms.ts`)
- `I*.ts` response types are aliases of the zod-inferred types in `contracts/responses.ts`

## Contracts (`src/app/contracts/`)
- `enums.ts` — FE literals (`TASK_PRIORITIES`, `WEEKDAYS`, …) and `narrow()`
- `common.ts` — `LIMITS`, `PATTERNS`, `ApiDate`, `DateOnly`, `Count`, `NullableText`, `OptionalText`
- `requests.ts` — zod request schemas (no `user_id`)
- `responses.ts` — zod response schemas, one per endpoint shape
- `forms.ts` — form value types (ISO-string dates)
- `mappers.ts` — `toCreateTaskRequest`, `toUpdateTaskRequest`, `toCreateProjectRequest`, `toUpdateProjectRequest`, `toCreateSubTaskRequest`, `toSignupRequest`, `toProfileUpdateRequest`, `toIso` (a `YYYY-MM-DD` string is local midnight, BUG-09b), `localMidnight`, `cleanRepeatDays`; tests `__tests__/mappers.test.ts` and `__tests__/mappersTimeZone.test.ts` (runs under `America/New_York` and `Asia/Manila` by setting `process.env.TZ` in `beforeAll`)
- `api-contract.json` — vendored copy of the BE export; `__fixtures__/` — captured BE responses
- `__tests__/` — contract, response-fixture and mapper tests; `zod-behavior.test.ts` pins how zod validates our schemas (Group B, must not change on a zod upgrade) and zod's default message wording (Group M)
- `../../../scripts/api-contract.mjs` — `contract:sync` / `contract:check`; `../../../vitest.config.ts`

## Schemas (`src/app/schemas/`)
- `loginSchema.tsx`, `signUpSchema.tsx`, `updateUserSchema.tsx`, `projectSchema.tsx`, `createTaskSchema.tsx`, `createSubTaskSchema.tsx` — form validation

## CI
- `.github/workflows/ci.yml` — lint, typecheck, test on every PR and on pushes to `main`

## Root config
- `package.json`, `pnpm-lock.yaml`, `next.config.*`, `tailwind.config.*`, `tsconfig.json`, `Dockerfile`, `.env.example`, `codegraph.json`
- `eslint.config.mjs` — NEXT-16 flat ESLint 9 config (`pnpm lint` = `eslint .`): `eslint-config-next` core-web-vitals + typescript, jsx-a11y recommended rules, `no-console`, the DEMO-01 `no-restricted-imports` block; react-hooks 7's React Compiler rules off; ignores `.next/`, `.claude/`, `.codegraph/`

## CMS (CMS-01, plan 62, Payload 3)
- `src/payload.config.ts` — Payload config: `cms-users`, `media`, `dev-projects`, `dev-experiences`, `releases` (UPD-01); globals `home`, `header`, `footer`, `developer-profile`, `updates-page` (UPD-01); Postgres adapter (`push: false`, `prodMigrations`), `/cms-api`, GraphQL off, Blob plugin only with a token, `cms-setup` bin
- `src/payload-types.ts` — generated (`pnpm cms:types`); `src/payload-migrations/` — schema and `seed_initial_content` migrations, `index.ts` lists them in run order. DEV-02: `20261208_173250_media_static_src` (media rows get `staticSrc`, `alt`, `caption`, `width`, `height`, `kind`, `caseOnly`; dated before the seed so a fresh database has the columns when the seed runs) and `20261209_040000_fill_portfolio_media` (fills `media` on `get-it-done`/`stash-it` only while empty). CMS-03: `20261209_065622_blob_object_key` adds `media._objectkey`, the hidden `_objectKey` field the Vercel Blob plugin adds when `BLOB_READ_WRITE_TOKEN` is set (generate schema migrations with a dummy Blob token, so the plugin is on as in production). UPD-01: `20261214_055017_updates_releases` (releases tables, `updates_page`), `20261214_055100_seed_releases` (code history, only missing versions) and `20261214_055200_header_updates_link` ("Updates" after Pricing in the CMS header, once)
- `src/app/(payload)/` — second root layout: `layout.tsx` (minimal html while off), `admin/[[...segments]]/` (admin UI, `importMap.js` generated), `cms-api/[...slug]/route.ts` (REST), `cms-preview/route.ts` and `exit/route.ts` (draft mode), `cms-media/[file]/route.ts` (local uploads)
- `src/cms/enabled.ts` — `cmsEnabled`, `blobEnabled`, `CMS_ROUTES`/`isCmsRoute`, `isFirstUserPath`
- `src/cms/load.ts` — `getHomeContent`, `getDeveloperContent`, `getUpdatesContent` (UPD-01), `loadWithFallback` (3 s, code content on any failure), `unstable_cache` under tags
- `src/cms/revalidate.ts` — `CMS_TAGS`, `shouldRevalidate`, `revalidateHooks`; `src/cms/errors.ts` — `describeCmsError` (no connection details)
- `src/cms/access.ts` — editors-only access; `src/cms/fields.ts` — field builders and validators (`headingEm`, URLs, YYYY-MM)
- `src/cms/blocks/homeBlocks.ts`, `globals/home.ts`, `globals/developerProfile.ts`, `collections/cmsUsers.ts`, `collections/media.ts`, `collections/developer.ts`, `collections/releases.ts`, `globals/updatesPage.ts` (UPD-01) — the schema
- `src/cms/map/home.ts`, `map/developer.ts`, `map/updates.ts` (UPD-01, `toReleaseDay` in Asia/Manila) — pure mappers from Payload docs to the page types; `seed/releaseDocs.ts` — `toReleaseDoc`, `withUpdatesLink` (UPD-01); `seed/toDocs.ts` — the inverse, for the seed migration (media as `staticSrc` rows); `seed/fillMedia.ts` — `fillPortfolioMedia` (DEV-02, only empty media, idempotent); `seed/portfolioMedia.ts` — `attachPortfolioMedia` (DEV-03: masters → Media, links rows without an upload, draft rule, `isUploadOf` accepts Payload's `-N` renames); `src/cms/staticSrc.ts` — `STATIC_SRC`/`isStaticSrc`/`validStaticSrc` (only `/developer/….webp|png|jpg|jpeg|avif`)
- `src/cms/codeContent.ts` — `CODE_HOME`, `CODE_DEVELOPER` (code content = fallback); `types.ts` — `HomeContent`, `DeveloperSource`
- `src/cms/preview.ts`, `previewUrl.ts`, `PreviewRefresh.tsx` — draft mode and live preview; `localMedia.ts` — `/cms-media` serving
- `src/cms/payloadReady.ts` — `payloadReady(label)`: can Payload start (per-request `cache`); `/admin` and `/cms-api` ask it first. `src/cms/unavailable.ts` — `CMS_UNAVAILABLE`, `logCmsFailure`. `src/cms/logger.ts` — Payload logger that drops its connect-failure line
- `src/cms/setup.ts` + `scripts/cms-setup-guard.mjs` — `pnpm cms:setup` (first editor; the user runs it)
- `src/cms/portfolioMedia.ts` — `pnpm cms:portfolio-media` (DEV-03, plan 67: uploads the HD masters into Media and links them; the guard also needs `BLOB_READ_WRITE_TOKEN` in the shell, or `CMS_LOCAL_DISK=1` for the local database; the user runs it against production)
- `src/app/(frontend)/(marketing)/MarketingShell.tsx`, `HomeView.tsx`, `pricing/PricingView.tsx` — the synchronous views the async pages and layout render with loaded content
- Tests: `src/cms/__tests__/cms.test.ts`, `src/__tests__/proxyCms.test.ts`, `src/cms/__tests__/migrationSnapshot.test.ts` (CMS-03: with and without a dummy Blob token, every table and column the Postgres adapter builds from the config is in the latest migration snapshot)
