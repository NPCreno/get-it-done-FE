"use client";
import { useEffect } from "react";
import { useFormState } from "@/app/context/FormProvider";
import { getAccessToken, parseJwt } from "../utils/utils";
import { useProfile } from "@/lib/query/queries";
import { useUnreadCount } from "@/lib/query/notifications";
import { useChatUnread } from "@/lib/query/chat";
import { shallowEqual } from "../utils/shallowEqual";
import { useNotificationStream } from "@/lib/useNotificationStream";
import { useFocusQueueFlush } from "@/lib/useFocusQueueFlush";
import ServerWakeBanner from "./ServerWakeBanner";
import EmailVerifyBanner from "./verify/EmailVerifyBanner";
import CommentsHost from "./comments/CommentsHost";
import LinksHost from "./links/LinksHost";
import ShortcutsHost from "./shortcuts/ShortcutsHost";
import FilesHost from "./files/FilesHost";
import QuickAddProvider from "./quickAdd/QuickAddProvider";
import AppShell from "./shell/AppShell";
import ShellPomodoro from "./shell/ShellPomodoro";
import GlobalSearch from "./search/GlobalSearch";
import { useAppearanceCookie } from "@/hooks/useAppearance";
import { withCookieAppearance } from "@/lib/appearance";
import { logOutAndLeave } from "@/lib/logOut";
import { useTimeZoneSync } from "@/lib/query/preferences";
import { timerService } from "@/lib/timerService";
import { soundOn } from "./settings/settingsCopy";

/**
 * Every signed-in page's layout. R1: the board 07 shell (`AppShell`), fed here with the data only a signed-in
 * page has: the profile, the notification stream, the unread counts (FEAT-08). The wake banner (UX-03) and the
 * email confirmation banner (FEAT-13) sit above the page; the page's own loader overlay (UX-04) covers the scroll box.
 */
export default function MainLayout({ children, wide = false }: { children: React.ReactNode; /** FEAT-16f: full-width content (Bulletin). */ wide?: boolean }) {
  const { userData, setUserData } = useFormState();
  const appearanceCookie = useAppearanceCookie();

  // The profile query owns the fetch (deduplicated and cached across pages). The
  // context user is replaced only when a field actually changed.
  useNotificationStream();
  // R3: finished focus rounds reach the server from any signed-in page.
  useFocusQueueFlush();
  // R4: the server schedules reminders in the account's zone; keep it the device's (once per session).
  useTimeZoneSync();
  const profile = useProfile();
  const unread = useUnreadCount();
  const chatUnread = useChatUnread().total;
  useEffect(() => {
    const token = getAccessToken();
    const jwtUser = token ? parseJwt(token)?.user : null;
    // RD-1: the token's copy of the user can predate the last appearance change; the cookie is current.
    if (jwtUser && jwtUser.user_id) setUserData((prev) => prev ?? withCookieAppearance(jwtUser, appearanceCookie));
    // Seeds once per mount: a later cookie change comes with the fresh profile anyway.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setUserData]);
  useEffect(() => {
    if (profile.data) {
      const fresh = profile.data;
      setUserData((prev) => (shallowEqual(prev, fresh) ? prev : fresh));
    }
  }, [profile.data, setUserData]);

  // R4 Settings → "Timer sound" (`soundFx`): the timer plays its sounds unless it was switched off.
  const soundFx = userData?.soundFx;
  useEffect(() => {
    timerService.setSoundEnabled(soundOn(soundFx));
  }, [soundFx]);

  const user = userData ? { name: userData.fullname || userData.username, email: userData.email } : null;

  return (
    <AppShell
      user={user}
      counts={{ notifications: unread, projects: chatUnread }}
      topBarExtras={
        <>
          {/* FEAT-20: search everything from any page (also Ctrl/Cmd+K and "/"). */}
          <GlobalSearch />
          <ShellPomodoro />
        </>
      }
      banner={
        <>
          <ServerWakeBanner />
          {/* FEAT-13: "Confirm your email" until the account confirms it; never blocks anything. */}
          <EmailVerifyBanner email={userData?.email} />
        </>
      }
      aside={
        <>
          <CommentsHost />
          <FilesHost />
          <LinksHost />
          <ShortcutsHost />
        </>
      }
      onLogout={logOutAndLeave}
      wide={wide}
    >
      <QuickAddProvider>{children}</QuickAddProvider>
    </AppShell>
  );
}
