"use client";
import Link from "next/link";
import type { Notification } from "@/app/contracts/responses";
import { notificationHref } from "@/lib/notificationRoutes";
import { cn } from "@/lib/utils";
import { NOTIFICATIONS_COPY, NOTIFICATION_ICONS } from "./notificationCopy";

/** Board 10's row: 40 px icon disc, the title and time, the body, the 10 px unread dot. */
const ROW = cn(
  "grid w-full grid-cols-[40px_minmax(0,1fr)_12px] items-start gap-3 p-4 text-left text-primary no-underline",
  "md:gap-4 md:px-5 md:py-[18px]",
  "transition-colors duration-fast hover:bg-surface-sunken",
  "focus-visible:relative focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
);

/**
 * The row's rounded corners follow the list's, so the hover fill stays inside the card. No separators: board 10
 * draws none (its `.n:first-child` matches every row, each being its li's only child), copied as drawn like R3.
 */
const EDGE = "[li:first-child>&]:rounded-t-[13px] [li:last-child>&]:rounded-b-[13px]";

export interface NotificationRowProps {
  item: Notification;
  time: string;
  /** Marks the row read (optimistic); the link then navigates as usual. */
  onActivate: (item: Notification) => void;
}

/**
 * A link when the row leads somewhere one of the FE's own routes (`notificationHref`), otherwise a button.
 * Either way, activating it marks it read. Unread rows say so to screen readers ("Unread: …").
 */
export default function NotificationRow({ item, time, onActivate }: NotificationRowProps) {
  const href = notificationHref(item);
  const unread = !item.read;
  const Icon = NOTIFICATION_ICONS[item.type];
  const body = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "grid size-10 place-items-center rounded-full",
          unread ? "bg-accent-subtle text-accent-text" : "bg-surface-sunken text-secondary"
        )}
      >
        <Icon className="size-5" strokeWidth={2} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-baseline justify-between gap-3">
          <span
            className={cn(
              "min-w-0 text-base leading-[22px] text-primary",
              unread ? "font-heading [font-weight:var(--w-heading)]" : "font-body font-normal"
            )}
          >
            {unread ? <span className="sr-only">{NOTIFICATIONS_COPY.unreadPrefix}</span> : null}
            {item.title}
          </span>
          <span className="whitespace-nowrap font-body text-sm leading-5 text-secondary [font-variant-numeric:tabular-nums]">
            {time}
          </span>
        </span>
        {item.message ? (
          <span className="max-w-[62ch] font-body text-sm leading-5 text-secondary">{item.message}</span>
        ) : null}
      </span>
      {unread ? <span aria-hidden="true" className="mt-1.5 size-2.5 rounded-full bg-accent" /> : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cn(ROW, EDGE)} onClick={() => onActivate(item)}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" className={cn(ROW, EDGE, "cursor-pointer")} onClick={() => onActivate(item)}>
      {body}
    </button>
  );
}
