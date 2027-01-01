"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import AppShell from "@/app/components/shell/AppShell";
import ShellPomodoro from "@/app/components/shell/ShellPomodoro";
import { Button } from "@/app/components/ui/button";
import { useDemoRuntime } from "./DemoRuntimeBoundary";

/**
 * The demo in the R1 shell (board 07). Deliberately no links to protected pages: the nav has only Today (it
 * stays on /demo), and the top bar's bell and account menu are replaced by Log in and Sign up free. The demo
 * notice sits under the top bar. No data hooks: the body runs on the in-browser fake API (0 BE requests).
 */
export default function DemoLayout({ children }: { children: ReactNode }) {
  const runtime = useDemoRuntime();
  const [resetting, setResetting] = useState(false);

  const reset = async () => {
    setResetting(true);
    try {
      await runtime.reset();
    } catch {
      // A reset failure leaves the current demo data as it was; nothing to report.
    } finally {
      setResetting(false);
    }
  };

  return (
    <AppShell
      user={null}
      navKeys={["today"]}
      navHrefs={{ today: "/demo" }}
      pathname="/demo"
      logoHref="/demo"
      topBarExtras={<ShellPomodoro />}
      topBarActions={
        <nav aria-label="Account" className="flex items-center gap-1">
          {/* BUG-15: a phone's bar has no room for both; there Log in is in the notice below. */}
          <Button asChild variant="ghost" size="sm" className="max-sm:hidden">
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/signup">
              <span>
                Sign up<span className="max-[379px]:sr-only"> free</span>
              </span>
            </Link>
          </Button>
        </nav>
      }
      notice={
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-accent-subtle px-4 py-2 font-body text-sm leading-5 text-primary md:px-6">
          <span>You&apos;re exploring a demo. Changes stay in this tab and reset on reload.</span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={reset} disabled={resetting} aria-label="Reset demo">
              Reset demo
            </Button>
            <Button asChild variant="ghost" size="sm" className="sm:hidden">
              <Link href="/login">Log in</Link>
            </Button>
          </div>
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
