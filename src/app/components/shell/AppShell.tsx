"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CalendarCheck, CalendarDays, Folder, Menu, Settings2 } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Avatar } from "@/app/components/ui/display";
import { NavItem, isActivePath, type NavItemMode } from "@/app/components/ui/controls";
import { Sheet } from "@/app/components/ui/overlay";
import ThemeWordmark from "@/app/components/brand/ThemeWordmark";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/app/components/shadcn/dropdown-menu";
import { KeyHint } from "@/app/components/shortcuts/KeyHint";
import { openSheet, useKeys } from "@/lib/shortcutStore";
import { cn } from "@/lib/utils";
import { feedbackHref } from "@/lib/feedback";
import { LogoTile } from "./LogoTile";
import { LOGO_HREF, LOGO_LABEL, SHELL_CLASSES, SHELL_NAV, bellLabel, countLabelFor, type ShellNavKey } from "./shellNav";

/*
 * R1 the app shell (board 07), presentational: no data hooks, so /demo can draw it too.
 * ≥ 1200: the 248 px sidebar (logo, Today / Projects / My month / Notifications / Settings). 768–1199: the 76 px icon rail
 * (labels visually hidden, counts as dots). Below 768: the 64 px top bar's menu button opens the 300 px sheet.
 * The top bar (64 px, raised, bottom border) holds the bell and the account menu at every width. Content is
 * at most 1040 px. Reserved slots (search, Pro plan, Shop) and the placeholder footer render nothing.
 */

const ICONS: Record<ShellNavKey, React.ReactNode> = {
  today: <CalendarCheck strokeWidth={2} />,
  projects: <Folder strokeWidth={2} />,
  month: <CalendarDays strokeWidth={2} />,
  notifications: <Bell strokeWidth={2} />,
  settings: <Settings2 strokeWidth={2} />,
};

export interface ShellUser {
  name: string;
  email: string;
}

export interface AppShellProps {
  children: React.ReactNode;
  /** Unread counts on the nav items (0 shows nothing). */
  counts?: Partial<Record<ShellNavKey, number>>;
  /** Signed-in user for the avatar and the sheet's account block; null while loading. */
  user: ShellUser | null;
  /** Which nav items to show (/demo shows only Today). Defaults to all five. */
  navKeys?: ShellNavKey[];
  /** Top bar, right side, before the bell (the Pomodoro mini timer: a listed deviation from board 07). */
  topBarExtras?: React.ReactNode;
  /** Replaces the bell and account menu (/demo: Log in · Sign up). */
  topBarActions?: React.ReactNode;
  /** Above the page inside the content column (the UX-03 wake banner). */
  banner?: React.ReactNode;
  /** Below the top bar, full width (the demo notice). */
  notice?: React.ReactNode;
  /** FEAT-29: a column beside the page (a task's comments), under the top bar. */
  aside?: React.ReactNode;
  onLogout?: () => void;
  /** Where the logo goes (the demo keeps visitors on /demo). */
  logoHref?: string;
  /** Override the active route (tests and /demo). */
  pathname?: string;
  /** Override a nav item's link (/demo: Today stays on /demo). */
  navHrefs?: Partial<Record<ShellNavKey, string>>;
  /** FEAT-16f: the content column fills the screen (the Bulletin dashboard) instead of stopping at 1040 px. */
  wide?: boolean;
}

function Logo({ withWord, className, href }: { withWord: "always" | "desk" | "never"; className?: string; href: string }) {
  return (
    <Link
      href={href}
      aria-label={LOGO_LABEL}
      className={cn(
        "inline-flex min-h-11 items-center gap-2.5 rounded-control text-primary no-underline",
        "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
        className
      )}
    >
      <LogoTile />
      {withWord !== "never" ? (
        <ThemeWordmark place="sidebar" className={withWord === "desk" ? "hidden desk:inline" : undefined} />
      ) : null}
    </Link>
  );
}

function NavList({ mode, keys, counts, pathname, onNavigate, className, hrefs = {} }: {
  hrefs?: Partial<Record<ShellNavKey, string>>;
  mode: NavItemMode;
  keys: ShellNavKey[];
  counts: Partial<Record<ShellNavKey, number>>;
  pathname: string;
  onNavigate?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {SHELL_NAV.filter((n) => keys.includes(n.key)).map((n) => {
        const count = counts[n.key] ?? 0;
        const href = hrefs[n.key] ?? n.href;
        return (
          <NavItem
            key={n.key}
            href={href}
            label={n.label}
            icon={ICONS[n.key]}
            active={isActivePath(pathname, href)}
            count={count}
            countLabel={countLabelFor(n.key, count)}
            mode={mode}
            onClick={onNavigate}
          />
        );
      })}
    </div>
  );
}

function AccountMenu({ user, onLogout, pathname }: { user: ShellUser | null; onLogout?: () => void; pathname: string }) {
  const { desk } = useKeys();
  const item =
    "flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-control px-3 font-body text-base font-bold leading-6 text-secondary outline-none " +
    "focus:bg-surface-sunken focus:text-primary data-[highlighted]:bg-surface-sunken data-[highlighted]:text-primary";
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Account menu">
          <Avatar name={user?.name} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="min-w-[220px] rounded-card border border-border bg-surface-raised p-1 text-primary shadow-raised">
        {user ? (
          <div className="flex items-center gap-3 px-3 pb-2 pt-2">
            <div className="min-w-0">
              <p className="truncate font-body text-base font-bold leading-6">{user.name}</p>
              <p className="truncate font-body text-sm leading-5 text-secondary">{user.email}</p>
            </div>
          </div>
        ) : null}
        <DropdownMenuItem asChild className={item}>
          <Link href="/profileSettings">Settings</Link>
        </DropdownMenuItem>
        {desk ? (
          <DropdownMenuItem className={item} onSelect={() => window.setTimeout(openSheet, 0)}>
            <span className="flex-1">Shortcuts</span>
            <KeyHint id="help" />
          </DropdownMenuItem>
        ) : null}
        {/* UPD-01 (handover §2): the public release history; no in-app version of the page. */}
        <DropdownMenuItem asChild className={item}>
          <Link href="/updates">What&apos;s new</Link>
        </DropdownMenuItem>
        {/* FEAT-21: deleted tasks, repeating tasks and projects, for 30 days. */}
        <DropdownMenuItem asChild className={item}>
          <Link href="/trash">Trash</Link>
        </DropdownMenuItem>
        {/* FEAT-06: the Feedback page, told which page it was opened from. */}
        <DropdownMenuItem asChild className={item}>
          <Link href={feedbackHref(pathname)}>Send feedback</Link>
        </DropdownMenuItem>
        {onLogout ? (
          <DropdownMenuItem className={item} onSelect={() => onLogout()}>
            Log out
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const SHELL_SHEET_ID = "shell-menu";

export default function AppShell({
  children,
  counts = {},
  user,
  navKeys = ["today", "projects", "month", "notifications", "settings"],
  topBarExtras,
  topBarActions,
  banner,
  notice,
  aside,
  onLogout,
  logoHref = LOGO_HREF,
  pathname: pathnameOverride,
  navHrefs,
  wide = false,
}: AppShellProps) {
  const routePath = usePathname();
  const pathname = pathnameOverride ?? routePath ?? "";
  const [sheetOpen, setSheetOpen] = React.useState(false);

  return (
    <div className={SHELL_CLASSES.root}>
      <nav aria-label="Main" className={SHELL_CLASSES.sidebar}>
        <Logo href={logoHref} withWord="desk" className="desk:self-start" />
        <NavList mode="shell" hrefs={navHrefs} keys={navKeys} counts={counts} pathname={pathname} className="mt-5 w-full items-center desk:items-stretch" />
      </nav>

      <div className={SHELL_CLASSES.main}>
        <header className={SHELL_CLASSES.topBar}>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open menu"
            aria-expanded={sheetOpen}
            aria-controls={SHELL_SHEET_ID}
            onClick={() => setSheetOpen(true)}
          >
            <Menu aria-hidden="true" strokeWidth={2} />
          </Button>
          <Logo href={logoHref} withWord="never" className="md:hidden" />
          <span className="flex-1" />
          {topBarExtras}
          {topBarActions ?? (
            <>
              <Button asChild variant="ghost" size="icon">
                <Link href="/notifications" aria-label={bellLabel(counts.notifications ?? 0)}>
                  <Bell aria-hidden="true" strokeWidth={2} />
                </Link>
              </Button>
              <AccountMenu user={user} onLogout={onLogout} pathname={pathname} />
            </>
          )}
        </header>
        {notice}
        {/* `relative` (BUG-06): absolute children (sr-only captions, the loader overlay) stay inside. */}
        <div className={SHELL_CLASSES.body}>
          <div className={SHELL_CLASSES.scroll}>
            <main className={SHELL_CLASSES.content}>
              <div className={wide ? SHELL_CLASSES.wrapWide : SHELL_CLASSES.wrap}>
                {banner}
                {children}
              </div>
            </main>
          </div>
          {aside}
        </div>
      </div>

      <Sheet
        id={SHELL_SHEET_ID}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        label="Menu"
        initialFocus="close"
        header={<Logo href={logoHref} withWord="always" />}
      >
        <nav aria-label="Main" className="mt-4">
          <NavList mode="full" hrefs={navHrefs} keys={navKeys} counts={counts} pathname={pathname} onNavigate={() => setSheetOpen(false)} />
        </nav>
        <span className="flex-1" />
        {user ? (
          <div className="mt-3 flex items-center gap-3 border-t border-border px-1 pt-4">
            <Avatar name={user.name} />
            <div className="min-w-0">
              <p className="truncate font-bold">{user.name}</p>
              <p className="truncate font-body text-sm leading-5 text-secondary">{user.email}</p>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
