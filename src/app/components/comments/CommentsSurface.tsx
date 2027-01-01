"use client";
import * as React from "react";
import { Dialog, DialogContent, DialogTitle } from "@/app/components/shadcn/dialog";
import { LAYER } from "@/app/components/ui/layers";
import { COMMENT_COPY } from "@/lib/comments";
import { closeComments, type OpenComments } from "@/lib/commentsPanel";
import CommentsPanel from "./CommentsPanel";

/** What `CommentsHost` loads when comments are opened: the panel, on a phone as a page of its own. */
export default function CommentsSurface({ target, phone }: { target: OpenComments; phone: boolean }) {
  const panel = <CommentsPanel key={target.taskId} target={target} phone={phone} />;
  return phone ? <PhonePage>{panel}</PhonePage> : panel;
}

/** As tall as what the keyboard leaves, so the box stays right above it. */
function PhonePage({ children }: { children: React.ReactNode }) {
  const view = React.useSyncExternalStore(
    React.useCallback((cb: () => void) => {
      const vv = window.visualViewport;
      vv?.addEventListener("resize", cb);
      vv?.addEventListener("scroll", cb);
      return () => {
        vv?.removeEventListener("resize", cb);
        vv?.removeEventListener("scroll", cb);
      };
    }, []),
    () => (window.visualViewport ? `${Math.round(window.visualViewport.height)}|${Math.round(window.visualViewport.offsetTop)}` : ""),
    () => ""
  );
  const [height, top] = view.split("|");
  return (
    <Dialog open onOpenChange={(o) => !o && closeComments()}>
      <DialogContent
        aria-describedby={undefined}
        overlayClassName={`fixed inset-0 bg-surface-raised ${LAYER.dialog}`}
        // The panel handles Esc itself (out of the box first, then closed), and gives the focus back.
        onEscapeKeyDown={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.target as HTMLElement | null)?.focus();
        }}
        style={view ? { height: `${height}px`, top: `${top}px` } : undefined}
        className="fixed inset-x-0 top-0 h-dvh"
      >
        <DialogTitle className="sr-only">{COMMENT_COPY.panel}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
