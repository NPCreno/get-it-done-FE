"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * CMS-01 (plan 62 §3): server-side live preview. Rendered only in draft mode. It tells the Payload admin (the parent
 * frame, or the opener of a preview popup) that the page is ready, and re-renders the page from the server when the
 * admin reports a save (`payload-document-event`). Messages from any other origin are ignored. This is Payload's
 * documented protocol, written out here so no extra package is needed.
 */
export default function PreviewRefresh() {
  const router = useRouter();
  useEffect(() => {
    const origin = window.location.origin;
    const ready = { type: "payload-live-preview", ready: true };
    if (window.parent !== window) window.parent.postMessage(ready, origin);
    window.opener?.postMessage(ready, origin);
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin) return;
      const data = event.data as { type?: unknown } | null;
      if (data && typeof data === "object" && data.type === "payload-document-event") router.refresh();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);
  return null;
}
