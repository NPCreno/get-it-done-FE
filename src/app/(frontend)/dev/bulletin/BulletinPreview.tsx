"use client";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import AppShell from "@/app/components/shell/AppShell";
import DashboardView from "@/app/components/dashboard/DashboardView";
import BulletinView from "@/app/components/bulletin/BulletinView";
import type { Layout, Upload, Widget } from "@/app/contracts/bulletin";
import { FormProvider, useFormState } from "@/app/context/FormProvider";
import { demoUserRecord } from "@/app/(frontend)/demo/demoUser";
import { systemClock } from "@/app/(frontend)/demo/fake/clock";
import { createDemoTransport } from "@/app/(frontend)/demo/fake/router";
import { buildSeed, DEMO_USER_ID } from "@/app/(frontend)/demo/fake/seed";
import { createDemoStore } from "@/app/(frontend)/demo/fake/store";
import { installApiTransport, type ApiTransportRequest } from "@/lib/apiTransport";
import { completePhone } from "@/lib/bulletin/layout";
import { createQueryClient } from "@/lib/query/client";
import { SharingContext } from "@/lib/sharing";

/*
 * DEV-05 /dev/bulletin: the Bulletin dashboard on the demo's in-browser fake API (no backend), with a made-up
 * layout: a heading, the Today cards, a note, a hand-lettered Text widget, a pattern background and three
 * stickers (inline SVG, so no upload or Blob store). Development only (page.dev.tsx). No board widget: the demo
 * API has no tasks-by-project route.
 */

const svg = (body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${body}</svg>`)}`;

const STAR = svg('<polygon points="100,12 126,72 190,78 142,122 156,186 100,152 44,186 58,122 10,78 74,72" fill="#F6C344" stroke="#B9851C" stroke-width="6" stroke-linejoin="round"/>');
const DONE = svg(
  '<circle cx="100" cy="100" r="88" fill="#5BB98B" stroke="#2F7D57" stroke-width="8"/><text x="100" y="116" text-anchor="middle" font-family="Georgia, serif" font-size="48" font-weight="700" fill="#fff">Done!</text>'
);
const SUN = svg(
  '<g stroke="#F29E4C" stroke-width="12" stroke-linecap="round"><line x1="100" y1="8" x2="100" y2="38"/><line x1="100" y1="162" x2="100" y2="192"/><line x1="8" y1="100" x2="38" y2="100"/><line x1="162" y1="100" x2="192" y2="100"/><line x1="35" y1="35" x2="56" y2="56"/><line x1="144" y1="144" x2="165" y2="165"/><line x1="35" y1="165" x2="56" y2="144"/><line x1="144" y1="56" x2="165" y2="35"/></g><circle cx="100" cy="100" r="46" fill="#FFD36E" stroke="#F29E4C" stroke-width="8"/>'
);

const upload = (id: string, url: string): Upload => ({ id, kind: "sticker", url, bytes: url.length, width: 200, height: 200, createdAt: "2026-12-20T09:00:00.000Z" });
const UPLOADS: Upload[] = [upload("upl-star", STAR), upload("upl-done", DONE), upload("upl-sun", SUN)];

const WIDE: Widget[] = [
  { id: "text-week", type: "text", x: 0, y: 0, w: 6, h: 1, config: { text: "This week: finish strong", style: "heading", align: "left", color: "ink", card: false } },
  { id: "wins", type: "wins", x: 0, y: 1, w: 12, h: 2, config: {} },
  { id: "taskBoard", type: "taskBoard", x: 0, y: 3, w: 6, h: 4, config: {} },
  { id: "trend", type: "trend", x: 6, y: 3, w: 6, h: 2, config: {} },
  { id: "streak", type: "streak", x: 6, y: 5, w: 3, h: 4, config: {} },
  { id: "note", type: "note", x: 9, y: 5, w: 3, h: 2, config: { text: "Launch checklist first, then the holiday break." } },
  { id: "focus", type: "focus", x: 9, y: 7, w: 3, h: 2, config: {} },
  { id: "month", type: "month", x: 0, y: 7, w: 6, h: 4, config: {} },
  { id: "distribution", type: "distribution", x: 6, y: 9, w: 3, h: 3, config: {} },
  { id: "text-hand", type: "text", x: 9, y: 9, w: 3, h: 2, config: { text: "Small steps, every day", style: "hand", align: "center", color: "accent", card: true } },
];

const LAYOUT: Layout = {
  wide: WIDE,
  phone: completePhone(WIDE, []),
  background: { kind: "pattern", value: "confetti", soften: true },
  stickers: [
    { id: "s-star", uploadId: "upl-star", x: 470, y: 0, size: 64, rotate: -12, z: 1 },
    { id: "s-done", uploadId: "upl-done", x: 640, y: 390, size: 88, rotate: 10, z: 2 },
    { id: "s-sun", uploadId: "upl-sun", x: 20, y: 610, size: 80, rotate: 0, z: -1 },
  ],
  version: 3,
};

const envelope = (data: unknown) => ({ status: 200, text: JSON.stringify({ status: "success", message: "ok", data }) });

function Identity({ children }: { children: ReactNode }) {
  const { userData, setUserData } = useFormState();
  useLayoutEffect(() => {
    setUserData(demoUserRecord(Date.now()));
  }, [setUserData]);
  return userData?.user_id === DEMO_USER_ID ? <>{children}</> : null;
}

export default function BulletinPreview() {
  const [qc] = useState(() => createQueryClient());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const store = createDemoStore(buildSeed(systemClock));
    const demo = createDemoTransport(() => store, systemClock);
    let layout = LAYOUT;
    const transport = async (req: ApiTransportRequest) => {
      if (req.path === "/dashboard/layout" && req.method === "GET") return envelope(layout);
      if (req.path === "/dashboard/layout" && req.method === "PUT") {
        layout = { ...(req.body as Layout), version: layout.version + 1 };
        return envelope(layout);
      }
      if (req.path === "/uploads" && req.method === "GET") return envelope(UPLOADS);
      return demo(req);
    };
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
            <AppShell user={{ name: "Rence Divina", email: "rence@example.test" }} counts={{ notifications: 3 }} pathname="/dashboard" wide>
              <DashboardView bulletin={(ctx) => <BulletinView {...ctx} />} />
            </AppShell>
          </QueryClientProvider>
        </SharingContext.Provider>
      </Identity>
    </FormProvider>
  );
}
