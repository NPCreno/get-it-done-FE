"use client";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import AppShell from "@/app/components/shell/AppShell";
import NotificationsView from "@/app/components/notifications/NotificationsView";
import SettingsView from "@/app/components/settings/SettingsView";
import { FormProvider, useFormState } from "@/app/context/FormProvider";
import { demoUserRecord } from "@/app/(frontend)/demo/demoUser";
import { installApiTransport, type ApiTransportRequest } from "@/lib/apiTransport";
import { createQueryClient } from "@/lib/query/client";
import { SharingContext } from "@/lib/sharing";

/*
 * R4 /dev/r4: boards 10 and 11 with the boards' own data, on an in-browser transport (no backend), for the
 * side-by-side check. Development only (page.dev.tsx). "Today" is pinned to Friday 27 Nov 2026, the first day
 * on which board 10's groups (Yesterday, then Wed and Mon earlier this week) all exist.
 */

const USER_ID = "board-user";
const TODAY = new Date(2026, 10, 27, 12, 0, 0);
const at = (daysBack: number, hour: number, minute: number) =>
  new Date(2026, 10, 27 - daysBack, hour, minute, 0).toISOString();

const row = (id: number, type: string, read: boolean, title: string, message: string, createdAt: string) => ({
  notif_id: `b${id}`,
  type,
  title,
  message,
  read,
  actionType: null,
  actionTarget: "/dashboard",
  createdAt,
});

const BOARD_10 = [
  row(1, "focusFinished", false, "Focus session finished", "Draft Q4 budget notes. Take five, then pick the next task.", at(0, 10, 40)),
  row(2, "taskDue", false, "Write the About page draft is due today", "In Website refresh. You planned 2 sessions and have done 1.", at(0, 9, 0)),
  row(3, "dailySummary", true, "Yesterday's summary", "4 of 5 done and 2 h 05 min focused. Book the dentist is still open.", at(0, 8, 0)),
  row(4, "projectProgress", false, "Move flat is past halfway", "9 of 16 tasks done. Next up: book the van for the 28th.", at(1, 18, 20)),
  row(5, "taskDue", true, "Book the van for the 28th was due Friday", "Give it a new day, or leave it where it is.", at(1, 9, 0)),
  row(6, "dailySummary", true, "Your week so far", "Monday to Wednesday: 12 tasks done.", at(2, 9, 0)),
  row(7, "info", true, "Reminders are on", "You'll get a nudge at 09:00 about tasks due that day. You can change this in Settings.", at(4, 9, 0)),
];

const PREFS = {
  notifyTaskReminders: true,
  notifyFocusFinished: true,
  notifyDailySummary: true,
  notifyWeeklyRecap: false,
  timeZone: "Asia/Singapore",
  passwordChangedAt: new Date(2026, 7, 14).toISOString(),
  createdAt: "2026-01-04T09:00:00.000Z",
};

async function transport(req: ApiTransportRequest): Promise<{ status: number; text: string }> {
  const ok = (data: unknown) => ({ status: 200, text: JSON.stringify({ status: "success", message: "ok", data }) });
  const p = req.path;
  if (req.method === "GET" && p === "/notifications") {
    const items = req.query?.filter === "unread" ? BOARD_10.filter((n) => !n.read) : BOARD_10;
    return ok({ items, unread_count: 3, next_cursor: null });
  }
  if (req.method === "GET" && p === "/users/me/preferences") return ok(PREFS);
  if (req.method === "GET" && (p === "/tokens" || p === "/oauth/grants")) return ok([]);
  if (req.method === "PATCH" && p.startsWith("/user/update/")) return { status: 200, text: JSON.stringify({}) };
  if (req.method === "PATCH") return ok(null);
  return { status: 501, text: '{"message":"Not in the board preview"}' };
}

function Identity({ children }: { children: ReactNode }) {
  const { userData, setUserData } = useFormState();
  useLayoutEffect(() => {
    setUserData({
      ...demoUserRecord(Date.now()),
      user_id: USER_ID,
      fullname: "Rence Divinagracia",
      username: "rence",
      email: "rence@gmail.com",
      theme: "system",
    });
  }, [setUserData]);
  return userData?.user_id === USER_ID ? <>{children}</> : null;
}

export default function R4Preview({ page }: { page: "notifications" | "settings" }) {
  const [qc] = useState(() => createQueryClient());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const release = installApiTransport(transport);
    setReady(true);
    return () => {
      setReady(false);
      release();
    };
  }, []);
  if (!ready) return null;
  return (
    <FormProvider>
      <Identity>
        <SharingContext.Provider value={false}>
          <QueryClientProvider client={qc}>
            <AppShell
              user={{ name: "Rence Divinagracia", email: "rence@gmail.com" }}
              counts={{ notifications: 3 }}
              pathname={page === "settings" ? "/profileSettings" : "/notifications"}
            >
              {page === "settings" ? <SettingsView /> : <NotificationsView clock={() => TODAY} />}
            </AppShell>
          </QueryClientProvider>
        </SharingContext.Provider>
      </Identity>
    </FormProvider>
  );
}
