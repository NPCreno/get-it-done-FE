import { CHANGE_TYPE_LABELS, RELEASE_TYPE_LABELS } from "@/features/updates/labels";
import type { ChangeType, ReleaseType } from "@/features/updates/types";
import { cn } from "@/lib/utils";

/**
 * UPD-01 (handover §6–§7): the small shared parts of `/updates`. Colours are Field notes role tokens or the
 * `--upd-*` tokens in marketing.css (contrast-tested); class strings stay static so Tailwind sees them.
 */

export const FOCUS = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

const TAG_LOOK: Record<ChangeType, string> = {
  new: "bg-[color:var(--upd-new-bg)] text-[color:var(--upd-new)]",
  improved: "bg-[color:var(--upd-improved-bg)] text-[color:var(--upd-improved)]",
  fixed: "bg-[color:var(--upd-fixed-bg)] text-[color:var(--upd-fixed)]",
  security: "bg-[color:var(--upd-security-bg)] text-[color:var(--upd-security)]",
  removed: "bg-[color:var(--upd-removed-bg)] text-[color:var(--upd-removed)]",
};

/** A change type's tag. Always its word: colour is never the only signal. */
export function TypeTag({ type, className }: { type: ChangeType; className?: string }) {
  return (
    <span className={cn("inline-flex h-[22px] items-center rounded-[6px] px-2 font-body text-[12px] font-semibold leading-none", TAG_LOOK[type], className)}>
      {CHANGE_TYPE_LABELS[type]}
    </span>
  );
}

const BADGE_LOOK: Record<ReleaseType, string> = {
  major: "border-transparent bg-accent-fill text-on-accent",
  minor: "border-accent-text text-accent-text",
  patch: "border-border text-secondary",
  hotfix: "border-transparent bg-[color:var(--upd-hi)] text-[color:var(--upd-on-hi)]",
};

export function ReleaseTypeBadge({ type }: { type: ReleaseType }) {
  return (
    <span className={cn("inline-flex h-[22px] items-center rounded-[6px] border px-2 font-body text-[12px] font-semibold leading-none", BADGE_LOOK[type])}>
      {RELEASE_TYPE_LABELS[type]}
    </span>
  );
}

const SVG = "h-4 w-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2]";

export function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn(SVG, className)}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function LinkIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn(SVG, className)}>
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
    </svg>
  );
}
