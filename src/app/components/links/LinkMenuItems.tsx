"use client";
import { MenuItem } from "@/app/components/ui/menu";
import { LINK_COPY } from "@/lib/links";
import { openLinkPicker, type LinkTask } from "@/lib/linksPanel";
import { useSharingEnabled } from "@/lib/sharing";

/** "Must come after…" and "Must come before…" in a task's options. */
export function LinkMenuItems({ task }: { task: LinkTask }) {
  if (!useSharingEnabled()) return null;
  return (
    <>
      <MenuItem shortcut="link" onSelect={() => openLinkPicker([task], "after")}>
        {LINK_COPY.mustAfter}
      </MenuItem>
      <MenuItem onSelect={() => openLinkPicker([task], "before")}>{LINK_COPY.mustBefore}</MenuItem>
    </>
  );
}
