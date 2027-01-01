"use client";
import * as React from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { openComments, useCommentsPanel } from "@/lib/commentsPanel";
import { useSessionUserId } from "@/lib/query/queries";
import { cn } from "@/lib/utils";

const CommentsSurface = dynamic(() => import("./CommentsSurface"), { ssr: false });

/**
 * FEAT-29: where a task's comments open. From 1100 px a 420 px column beside the page, which keeps working; below
 * that (and on Today), over the page's right edge; on a phone, a page of its own. Every page has this, so the panel
 * and its requests are loaded only when they are needed.
 */
export default function CommentsHost() {
  const qc = useQueryClient();
  const userId = useSessionUserId();
  const open = useCommentsPanel();
  const pathname = usePathname();
  const phone = useMediaQuery("(max-width: 767px)");
  React.useEffect(() => {
    if (!userId) return;
    const again = () => void import("@/lib/query/comments").then((m) => m.retryUnsent(qc, userId)).catch(() => undefined);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [qc, userId]);

  const target = open && open.path === pathname ? open : null;
  return (
    <>
      <React.Suspense fallback={null}>
        <LinkedComment />
      </React.Suspense>
      {!target ? null : phone ? (
        <CommentsSurface target={target} phone />
      ) : (
        <aside
          className={cn(
            "absolute inset-y-0 right-0 z-40 w-[420px] border-l border-border bg-surface-raised shadow-overlay",
            // Today's widgets are laid out for the whole page, so there it stays over the edge.
            pathname !== "/dashboard" && "min-[1100px]:static min-[1100px]:z-auto min-[1100px]:shrink-0 min-[1100px]:shadow-none"
          )}
        >
          <CommentsSurface target={target} phone={false} />
        </aside>
      )}
    </>
  );
}

/** `?task=…&comment=…` (a notification, a copied link): opens the panel there, then leaves the address. */
function LinkedComment() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const taskId = params?.get("task");
  const commentId = params?.get("comment");
  React.useEffect(() => {
    if (!taskId || !commentId) return;
    openComments({ taskId, commentId });
    const rest = new URLSearchParams(params?.toString() ?? "");
    rest.delete("task");
    rest.delete("comment");
    router.replace(rest.size ? `${pathname}?${rest}` : (pathname ?? "/"), { scroll: false });
  }, [taskId, commentId, params, pathname, router]);
  return null;
}
