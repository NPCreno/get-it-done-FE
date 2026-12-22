"use client";
import { useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, SearchX } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { cn } from "@/lib/utils";
import { ERROR_COPY, errorReference } from "./errorCopy";

/**
 * ARCH-04: the one fallback for a route segment that failed (`error.tsx`, `global-error.tsx`) or a page that
 * isn't there (`not-found.tsx`). `place="app"` sits in the shell's content column, so the sidebar and top bar
 * stay usable; `place="page"` fills the screen (auth, demo, OAuth, the CMS-free pages and the global fallback);
 * `place="section"` fills the space between a layout's own header and footer (marketing).
 * Colours are theme tokens only (RD-2). The heading takes focus on mount so keyboard and screen reader users
 * land on the explanation instead of on <body>.
 */
export type RouteErrorPlace = "app" | "page" | "section";

const FRAME: Record<RouteErrorPlace, string> = {
  app: "flex w-full justify-center pt-4 md:pt-10",
  page: "grid min-h-screen w-full place-items-center bg-surface p-4 text-primary",
  section: "grid min-h-[60vh] w-full place-items-center px-4 py-16",
};

const CARD =
  "flex w-full max-w-[520px] flex-col items-start gap-4 rounded-card border border-border bg-surface-raised p-6 md:p-8 text-primary";
const HEADING = "font-head [font-weight:var(--w-head)] text-[24px] leading-[30px] tracking-[-.01em] outline-none";

interface ShellProps {
  place: RouteErrorPlace;
  icon: "error" | "missing";
  title: string;
  body: string;
  children?: React.ReactNode;
  footnote?: string | null;
}

export function RouteMessage({ place, icon, title, body, children, footnote }: ShellProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  const Icon = icon === "error" ? AlertTriangle : SearchX;
  // In the shell, AppShell already draws <main>; on its own the message is the page's main landmark.
  const Frame = place === "app" ? "div" : "main";
  return (
    <Frame className={FRAME[place]} data-route-message={icon}>
      <section aria-labelledby="route-message-title" className={CARD}>
        <span className="grid size-11 place-items-center rounded-full bg-surface-sunken">
          <Icon aria-hidden="true" className={cn("size-6", icon === "error" ? "text-th-danger-t" : "text-secondary")} />
        </span>
        <h1 id="route-message-title" ref={headingRef} tabIndex={-1} className={HEADING}>
          {title}
        </h1>
        <p className="text-secondary">{body}</p>
        {children ? <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">{children}</div> : null}
        {footnote ? <p className="text-xs leading-4 text-secondary">{footnote}</p> : null}
      </section>
    </Frame>
  );
}

export interface RouteErrorProps {
  error: unknown;
  retry: () => void;
  place: RouteErrorPlace;
  /** Names the page in the shell ("Projects hit a problem…"); omitted outside the shell. */
  pageName?: string;
  homeHref: string;
  homeLabel: string;
}

export default function RouteError({ error, retry, place, pageName, homeHref, homeLabel }: RouteErrorProps) {
  // `retry()` re-renders the segment inside a transition; the button reads "Trying again…" meanwhile.
  const [pending, startTransition] = useTransition();
  const reference = errorReference(error);
  return (
    <RouteMessage
      place={place}
      icon="error"
      title={ERROR_COPY.title}
      body={pageName ? ERROR_COPY.appBody(pageName) : ERROR_COPY.pageBody}
      footnote={reference ? ERROR_COPY.reference(reference) : null}
    >
      <Button aria-disabled={pending} onClick={pending ? undefined : () => startTransition(() => retry())}>
        {pending ? ERROR_COPY.retrying : ERROR_COPY.retry}
      </Button>
      <Button asChild variant="secondary">
        <Link href={homeHref}>{homeLabel}</Link>
      </Button>
    </RouteMessage>
  );
}
