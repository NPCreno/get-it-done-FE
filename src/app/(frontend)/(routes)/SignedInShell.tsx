"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import MainLayout from "@/app/components/MainLayout";
import { shellWide } from "@/app/components/errors/errorCopy";
import { usePreferences } from "@/lib/query/preferences";

/**
 * ARCH-04: the signed-in pages' shell (PERF-01: rendered by the server `layout.tsx`, which prefetches the stable
 * reads). The shell (`MainLayout`: sidebar, top bar, wake banner, the
 * notification stream) mounts once and stays across navigations; `loading.tsx` and `error.tsx` below render
 * inside its content column, so a failing page never takes the sidebar with it.
 * FEAT-16f: the content is full width on Today in Bulletin mode (the same preferences query the page reads).
 */
export default function SignedInShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const prefs = usePreferences();
  return <MainLayout wide={shellWide(pathname, prefs.data?.dashboardMode)}>{children}</MainLayout>;
}
