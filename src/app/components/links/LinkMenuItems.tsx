"use client";
import { MenuItem } from "@/app/components/ui/menu";
import { LINK_COPY } from "@/lib/links";
import { openLinkPicker, type LinkTask } from "@/lib/linksPanel";
import { useSharingEnabled } from "@/lib/sharing";

/** "Must come after…" and "Must come before…" in a task's options. */
export function LinkMenuItems({ task, hint }: { task: LinkTask; hint?: string }) {
  if (!useSharingEnabled()) return null;
  return (
    <>
      <MenuItem onSelect={() => openLinkPicker([task], "after")}>
        <span className="flex-1">{LINK_COPY.mustAfter}</span>
        {hint ? <kbd className="text-xs text-secondary">{hint}</kbd> : null}
      </MenuItem>
      <MenuItem onSelect={() => openLinkPicker([task], "before")}>{LINK_COPY.mustBefore}</MenuItem>
    </>
  );
}
