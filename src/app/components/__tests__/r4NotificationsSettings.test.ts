import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MutationObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/userRequests", () => ({
  updatePreferences: vi.fn(),
  getPreferences: vi.fn(),
  changePassword: vi.fn(),
  deleteAccount: vi.fn(),
}));

import { updatePreferences } from "@/app/api/userRequests";
import { NOTIFICATION_TYPES } from "@/app/contracts/enums";
import type { Notification, NotificationPreferences } from "@/app/contracts/responses";
import { NotificationPreferencesSchema, NotificationsPageSchema } from "@/app/contracts/responses";
import { ChangePasswordRequestSchema, DeleteAccountRequestSchema, UpdatePreferencesRequestSchema, UpdateUserRequestSchema } from "@/app/contracts/requests";
import { notificationHref } from "@/lib/notificationRoutes";
import { qk } from "@/lib/query/keys";
import { invalidationsFor } from "@/lib/query/invalidation";
import { setPreferenceOptions, timeZoneToSync, writeSwitch } from "@/lib/query/preferences";
import { deferred, failResult, flush, okResult, testClient } from "@/lib/query/__tests__/helpers";
import { notificationGroup, notificationTime } from "@/lib/whenLabel";
import NotificationRow from "../notifications/NotificationRow";
import {
  NOTIFICATIONS_COPY,
  NOTIFICATION_ICONS,
  filterFromParam,
  groupNotifications,
  notificationTabs,
  notificationsHref,
} from "../notifications/notificationCopy";
import { passwordFormError } from "../settings/PasswordSection";
import { MODE_CARDS, SETTINGS_COPY, modeHint, passwordChangedText, savedAtText, soundOn } from "../settings/settingsCopy";

const src = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");

const n = (over: Partial<Notification> = {}): Notification => ({
  notif_id: "n1",
  type: "taskDue",
  title: "Write the About page draft is due today",
  message: "In Website refresh.",
  read: false,
  actionType: null,
  actionTarget: null,
  createdAt: "2026-11-25T01:00:00.000Z",
  ...over,
});

// Wednesday 25 Nov 2026, 12:00 in Singapore (04:00 UTC).
const NOW = new Date("2026-11-25T04:00:00.000Z");
const SG = "Asia/Singapore";
const NY = "America/New_York";

describe("R4 day groups and time labels (board 10)", () => {
  it("Today, Yesterday, Earlier this week (since Monday), Last week, then the month", () => {
    expect(notificationGroup("2026-11-25T02:40:00Z", NOW, SG)).toBe("Today"); // 10:40 SG
    expect(notificationGroup("2026-11-24T10:20:00Z", NOW, SG)).toBe("Yesterday"); // Tue 18:20
    expect(notificationGroup("2026-11-23T01:00:00Z", NOW, SG)).toBe("Earlier this week"); // Mon 09:00
    expect(notificationGroup("2026-11-22T15:00:00Z", NOW, SG)).toBe("Last week"); // Sun 23:00
    expect(notificationGroup("2026-11-16T01:00:00Z", NOW, SG)).toBe("Last week"); // Mon a week ago
    expect(notificationGroup("2026-11-15T01:00:00Z", NOW, SG)).toBe("November");
    expect(notificationGroup("2026-10-03T01:00:00Z", NOW, SG)).toBe("October");
    expect(notificationGroup("2025-10-03T01:00:00Z", NOW, SG)).toBe("October 2025");
  });

  it("the local zone decides the day: 23:30 UTC Tuesday is Wednesday in Singapore and Tuesday in New York", () => {
    const at = "2026-11-24T23:30:00Z";
    expect(notificationGroup(at, NOW, SG)).toBe("Today");
    expect(notificationTime(at, NOW, SG)).toBe("07:30");
    // In New York it is Tue 18:30, and NOW is Tue 23:00 there.
    expect(notificationGroup(at, NOW, NY)).toBe("Today");
    expect(notificationTime(at, NOW, NY)).toBe("18:30");
  });

  it("the week boundary: on a Monday, Sunday is Yesterday and Saturday is Last week", () => {
    const monday = new Date("2026-11-23T04:00:00Z"); // Mon 12:00 SG
    expect(notificationGroup("2026-11-22T04:00:00Z", monday, SG)).toBe("Yesterday");
    expect(notificationGroup("2026-11-21T04:00:00Z", monday, SG)).toBe("Last week");
    expect(notificationTime("2026-11-21T04:00:00Z", monday, SG)).toBe("21 Nov");
  });

  it("times: 10:40 today and yesterday, the weekday this week, 12 Nov before", () => {
    expect(notificationTime("2026-11-25T02:40:00Z", NOW, SG)).toBe("10:40");
    expect(notificationTime("2026-11-24T10:20:00Z", NOW, SG)).toBe("18:20");
    expect(notificationTime("2026-11-23T01:00:00Z", NOW, SG)).toBe("Mon");
    expect(notificationTime("2026-11-12T01:00:00Z", NOW, SG)).toBe("12 Nov");
  });

  it("groups keep the server's order and carry each row's time", () => {
    const groups = groupNotifications(
      [
        n({ notif_id: "a", createdAt: "2026-11-25T02:40:00Z" }),
        n({ notif_id: "b", createdAt: "2026-11-25T01:00:00Z" }),
        n({ notif_id: "c", createdAt: "2026-11-24T10:20:00Z" }),
        n({ notif_id: "d", createdAt: "2026-11-23T01:00:00Z" }),
      ],
      NOW,
      SG
    );
    expect(groups.map((g) => [g.name, g.rows.map((r) => `${r.item.notif_id} ${r.time}`)])).toEqual([
      ["Today", ["a 10:40", "b 09:00"]],
      ["Yesterday", ["c 18:20"]],
      ["Earlier this week", ["d Mon"]],
    ]);
  });
});

describe("R4 icons, links and the tab", () => {
  it("every type has board 10's icon; the award kinds share one", () => {
    for (const t of NOTIFICATION_TYPES) expect(NOTIFICATION_ICONS[t]).toBeTruthy();
    expect(NOTIFICATION_ICONS.taskDue.displayName).toBe("Clock");
    expect(NOTIFICATION_ICONS.focusFinished.displayName).toBe("Timer");
    expect(NOTIFICATION_ICONS.dailySummary.displayName).toBe("ListChecks");
    expect(NOTIFICATION_ICONS.projectProgress.displayName).toBe("Folder");
    expect(NOTIFICATION_ICONS.info.displayName).toBe("Bell");
    expect(NOTIFICATION_ICONS.assignment.displayName).toBe("UserPlus");
    for (const t of ["achievement", "milestone", "streak", "levelUp", "reward"] as const) {
      expect(NOTIFICATION_ICONS[t]).toBe(NOTIFICATION_ICONS.achievement);
    }
  });

  it("a row links only to the FE's own routes; anything else is a button", () => {
    expect(notificationHref({ type: "taskDue", actionTarget: "/dashboard" })).toBe("/dashboard");
    expect(notificationHref({ type: "info", actionTarget: "/profileSettings" })).toBe("/profileSettings");
    expect(notificationHref({ type: "taskDue", actionTarget: "/projects/9f1c2a7e-1b2c-4d5e-8f90-123456789abc" })).toBe(
      "/projects/9f1c2a7e-1b2c-4d5e-8f90-123456789abc"
    );
    expect(notificationHref({ type: "projectProgress", actionTarget: "/projects/12" })).toBe("/projects/12");
    for (const bad of ["/achievements", "/rewards", "/tasks", "https://evil.example/", "//evil.example", "/projects/../admin", "/projects/1?x=1", "/projects/", "javascript:alert(1)", "/dashboard/"]) {
      expect(notificationHref({ type: "taskDue", actionTarget: bad }), bad).toBeNull();
    }
    expect(notificationHref({ type: "assignment", actionTarget: null })).toBe("/projects");
    expect(notificationHref({ type: "achievement", actionTarget: "/achievements" })).toBeNull();
  });

  it("renders a link for a real route and a button otherwise, with the hidden Unread prefix", () => {
    const onActivate = () => {};
    const link = renderToStaticMarkup(createElement(NotificationRow, { item: n({ actionTarget: "/dashboard" }), time: "09:00", onActivate }));
    expect(link).toMatch(/^<a [^>]*href="\/dashboard"/);
    expect(link).toContain(`<span class="sr-only">${NOTIFICATIONS_COPY.unreadPrefix}</span>`);
    const button = renderToStaticMarkup(createElement(NotificationRow, { item: n({ read: true, actionTarget: "/rewards" }), time: "Mon", onActivate }));
    expect(button).toMatch(/^<button type="button"/);
    expect(button).not.toContain("Unread: ");
  });

  it("the tab lives in the URL: ?tab=unread, anything else is All", () => {
    expect(filterFromParam("unread")).toBe("unread");
    expect(filterFromParam("all")).toBe("all");
    expect(filterFromParam(null)).toBe("all");
    expect(filterFromParam("UNREAD")).toBe("all");
    expect(notificationsHref("unread")).toBe("/notifications?tab=unread");
    expect(notificationsHref("all")).toBe("/notifications");
    expect(notificationTabs(3).map((t) => t.label)).toEqual(["All", "Unread · 3"]);
    expect(notificationTabs(0).map((t) => t.label)).toEqual(["All", "Unread"]);
  });

  it("the view renders the server's loading state until hydration ends (the shell's count shares the All list)", () => {
    const v = src("app/components/notifications/NotificationsView.tsx");
    expect(v).toContain("const hydrated = useHydrated();");
    expect(v).toContain("const unread = hydrated ? liveUnread : 0;");
  });

  it("a row read on the Unread tab stays until that list refetches: mark-read refreshes only the All list", () => {
    expect(invalidationsFor("notification-read", "u1")).toEqual([qk.notificationsList("u1", "all")]);
    expect(qk.notificationsList("u1", "unread").slice(0, 3)).toEqual(qk.notifications("u1"));
  });
});

describe("R4 Settings copy and rules (board 11)", () => {
  it("Saved at HH:mm, 24-hour, local", () => {
    expect(savedAtText(new Date("2026-11-25T02:42:00Z"), SG)).toBe("Saved at 10:42");
    expect(savedAtText(new Date("2026-11-25T14:05:00Z"), SG)).toBe("Saved at 22:05");
  });

  it("the System mode card says what the device shows now", () => {
    expect(modeHint("system", "dark")).toBe("Default · now dark");
    expect(modeHint("system", "light")).toBe("Default · now light");
    expect(modeHint("light", "dark")).toBe("Always light");
    expect(modeHint("dark", "light")).toBe("Always dark");
    expect(MODE_CARDS.map((c) => c.name)).toEqual(["Light", "Dark", "System"]);
  });

  it("password changed: this year, a past year, never", () => {
    expect(passwordChangedText("2026-08-14T03:00:00Z", NOW, SG)).toBe("Last changed in August.");
    expect(passwordChangedText("2025-08-14T03:00:00Z", NOW, SG)).toBe("Last changed in August 2025.");
    expect(passwordChangedText(null, NOW, SG)).toBe("Not changed since you signed up.");
  });

  it("Timer sound is on unless switched off (null keeps today's sound)", () => {
    expect(soundOn(null)).toBe(true);
    expect(soundOn(undefined)).toBe(true);
    expect(soundOn("true")).toBe(true);
    expect(soundOn("false")).toBe(false);
  });

  it("the password dialog checks the current password and the signup rule before sending", () => {
    expect(passwordFormError("", "secret12")).toBe("Enter your current password.");
    expect(passwordFormError("old", "")).toBeTruthy();
    expect(passwordFormError("old", "short1")).toBeNull();
    expect(passwordFormError("old", "nodigits")).toBeTruthy();
    expect(passwordFormError("old", "secret12")).toBeNull();
  });

  it("dialog errors go to an inline alert that takes focus; the delete dialog focuses Keep my account first", () => {
    for (const file of ["app/components/settings/PasswordSection.tsx", "app/components/settings/DeleteAccountSection.tsx"]) {
      const s = src(file);
      expect(s).toContain('<InlineAlert ref={alertRef} tone="error" tabIndex={-1}>');
      expect(s).toContain("const alertRef = useFocusOnFailure(failures);");
      expect(s).toContain("setFailures((n) => n + 1);");
    }
    const del = src("app/components/settings/DeleteAccountSection.tsx");
    expect(del).toContain("initialFocusRef={keepRef}");
    expect(del).toContain('<Button type="submit" variant="destructive"');
    expect(del).toContain("if (r.ok) await leave();");
    expect(SETTINGS_COPY.deleteAccount.dialogTitle).toBe("Delete your account?");
    expect(SETTINGS_COPY.deleteAccount.keep).toBe("Keep my account");
  });

  it("the Settings page has no Log out button any more (R1's account menu has it)", () => {
    expect(src("app/components/settings/SettingsView.tsx")).not.toMatch(/logOutAndLeave|>\s*Log out\s*</);
  });

  it("the email is read-only with no hint; Change photo and the weekly recap are not rendered", () => {
    const account = src("app/components/settings/AccountSection.tsx");
    expect(account).toMatch(/readOnly\s+aria-readonly="true"/);
    expect(account).not.toMatch(/>\s*Change photo\s*</);
    // The doc comment names the hidden group; no row or switch is rendered for it.
    expect(src("app/components/settings/NotificationPrefsSection.tsx")).not.toMatch(/notifyWeeklyRecap|>s*By emails*</);
  });
});

describe("R4 notification switch: optimistic save and roll-back", () => {
  const U = "u1";
  const prefs: NotificationPreferences = {
    notifyTaskReminders: true,
    notifyFocusFinished: true,
    notifyDailySummary: true,
    notifyWeeklyRecap: false,
    timeZone: "UTC",
    passwordChangedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    monthReviewSeen: null,
    dashboardMode: null, shortcuts: null,
  };
  beforeEach(() => vi.clearAllMocks());

  it("writeSwitch changes one key and returns the same object when nothing changes", () => {
    expect(writeSwitch(prefs, "notifyDailySummary", true)).toBe(prefs);
    expect(writeSwitch(prefs, "notifyDailySummary", false)).toEqual({ ...prefs, notifyDailySummary: false });
    expect(writeSwitch(undefined, "notifyDailySummary", false)).toBeUndefined();
  });

  it("flips at once, sends only that key, and rolls back on failure", async () => {
    const qc = testClient();
    qc.setQueryData(qk.preferences(U), prefs);
    const gate = deferred<ReturnType<typeof failResult>>();
    vi.mocked(updatePreferences).mockReturnValueOnce(gate.promise as never);
    const m = new MutationObserver(qc, setPreferenceOptions(qc, U));
    const p = m.mutate({ key: "notifyTaskReminders", value: false }).catch(() => {});
    await flush();
    expect(qc.getQueryData<NotificationPreferences>(qk.preferences(U))!.notifyTaskReminders).toBe(false);
    gate.resolve(failResult("http") as never);
    await p;
    expect(updatePreferences).toHaveBeenCalledWith({ notifyTaskReminders: false });
    expect(qc.getQueryData<NotificationPreferences>(qk.preferences(U))!.notifyTaskReminders).toBe(true);
  });

  it("a failed save leaves a newer flip of the same switch alone (compare-and-swap)", async () => {
    const qc = testClient();
    qc.setQueryData(qk.preferences(U), prefs);
    vi.mocked(updatePreferences).mockResolvedValueOnce(failResult("http") as never);
    const m = new MutationObserver(qc, setPreferenceOptions(qc, U));
    const p = m.mutate({ key: "notifyFocusFinished", value: false }).catch(() => {});
    await flush();
    // Something newer put it back on meanwhile.
    qc.setQueryData<NotificationPreferences>(qk.preferences(U), (d) => writeSwitch(d, "notifyFocusFinished", true));
    await p;
    expect(qc.getQueryData<NotificationPreferences>(qk.preferences(U))!.notifyFocusFinished).toBe(true);
  });

  it("success keeps the new value", async () => {
    const qc = testClient();
    qc.setQueryData(qk.preferences(U), prefs);
    vi.mocked(updatePreferences).mockResolvedValueOnce(okResult({ ...prefs, notifyDailySummary: false }) as never);
    await new MutationObserver(qc, setPreferenceOptions(qc, U)).mutate({ key: "notifyDailySummary", value: false });
    expect(qc.getQueryData<NotificationPreferences>(qk.preferences(U))!.notifyDailySummary).toBe(false);
  });
});

describe("R4 time-zone sync (plan §3)", () => {
  it("sends the device zone only when it differs, and once per session", () => {
    expect(timeZoneToSync("Asia/Singapore", "UTC", null)).toBe("Asia/Singapore");
    expect(timeZoneToSync("Asia/Singapore", null, null)).toBe("Asia/Singapore");
    expect(timeZoneToSync("Asia/Singapore", "Asia/Singapore", null)).toBeNull();
    expect(timeZoneToSync("Asia/Singapore", "UTC", "Asia/Singapore")).toBeNull();
    expect(timeZoneToSync("Europe/Paris", "UTC", "Asia/Singapore")).toBe("Europe/Paris");
    expect(timeZoneToSync("", "UTC", null)).toBeNull();
  });

  it("never runs in /demo: the hook bails out while a transport is installed, and the demo has no MainLayout", () => {
    const s = src("lib/query/preferences.ts");
    expect(s).toContain("if (!loaded || !userId || getActiveApiTransport() !== null) return;");
    expect(src("app/components/MainLayout.tsx")).toContain("useTimeZoneSync();");
    expect(src("app/(frontend)/demo/DemoLayout.tsx")).not.toContain("useTimeZoneSync");
  });
});

describe("R4 transport schemas (R4a contract)", () => {
  it("the notification list matches the contract: filters, row fields, and every BE link is one the FE follows", async () => {
    const contract = (await import("@/app/contracts/api-contract.json")).default as unknown as {
      notifications: { filters: string[]; fields: { item: string[]; page: string[] }; links: string[] };
    };
    const { NOTIFICATION_FILTERS } = await import("@/app/contracts/enums");
    const { NotificationSchema } = await import("@/app/contracts/responses");
    expect([...NOTIFICATION_FILTERS]).toEqual(contract.notifications.filters);
    expect(Object.keys(NotificationSchema.shape).sort()).toEqual([...contract.notifications.fields.item].sort());
    expect(Object.keys(NotificationsPageSchema.shape).sort()).toEqual([...contract.notifications.fields.page].sort());
    for (const link of contract.notifications.links) {
      const sample = link.replace(":project_id", "9f1c2a7e-1b2c-4d5e-8f90-123456789abc");
      expect(notificationHref({ type: "info", actionTarget: sample }), link).toBe(sample);
    }
  });

  it("the FE schemas carry exactly the contract's account fields", async () => {
    const contract = (await import("@/app/contracts/api-contract.json")).default as unknown as {
      account: { fields: Record<string, string[]> };
    };
    const f = contract.account.fields;
    expect(Object.keys(NotificationPreferencesSchema.shape).sort()).toEqual([...f.preferences].sort());
    expect(Object.keys(UpdatePreferencesRequestSchema.shape).sort()).toEqual([...f.preferencesBody].sort());
    expect(Object.keys(ChangePasswordRequestSchema.shape).sort()).toEqual([...f.passwordBody].sort());
    expect(Object.keys(DeleteAccountRequestSchema.shape).sort()).toEqual([...f.deleteBody].sort());
  });

  it("preferences parse; a missing date is null, not undefined", () => {
    const p = NotificationPreferencesSchema.parse({
      notifyTaskReminders: true,
      notifyFocusFinished: false,
      notifyDailySummary: true,
      notifyWeeklyRecap: false,
      timeZone: null,
      passwordChangedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    expect(p.passwordChangedAt).toBeNull();
    expect(NotificationPreferencesSchema.safeParse({ notifyTaskReminders: "yes" }).success).toBe(false);
  });

  it("the PATCH body is a whitelist subset; password and delete need their fields", () => {
    expect(UpdatePreferencesRequestSchema.safeParse({ notifyTaskReminders: false }).success).toBe(true);
    expect(UpdatePreferencesRequestSchema.safeParse({ timeZone: "" }).success).toBe(false);
    expect(UpdatePreferencesRequestSchema.parse({ notifyDailySummary: true, fullname: "x" })).toEqual({ notifyDailySummary: true });
    expect(ChangePasswordRequestSchema.safeParse({ currentPassword: "", newPassword: "secret12" }).success).toBe(false);
    expect(ChangePasswordRequestSchema.safeParse({ currentPassword: "old", newPassword: "secret12" }).success).toBe(true);
    expect(DeleteAccountRequestSchema.safeParse({ password: "" }).success).toBe(false);
    expect(UpdateUserRequestSchema.parse({ password: "secret12", fullname: "Ann Lee" })).toEqual({ fullname: "Ann Lee" });
  });

  it("the new kinds parse with actionTarget; an older row without actionTarget gets null", () => {
    const page = NotificationsPageSchema.parse({
      items: [
        { notif_id: "1", type: "focusFinished", title: "Focus session finished", message: null, read: false, actionType: null, actionTarget: "/dashboard", createdAt: "2026-11-25T02:40:00.000Z" },
        { notif_id: "2", type: "achievement", title: "You've completed 5 tasks", message: "m", read: true, actionType: "acknowledge", createdAt: "2026-11-20T02:40:00.000Z" },
      ],
      unread_count: 1,
      next_cursor: null,
    });
    expect(page.items.map((i) => i.actionTarget)).toEqual(["/dashboard", null]);
  });
});
