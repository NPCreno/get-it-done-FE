"use client";

import { useEffect } from "react";
import { browserStore, rememberRef } from "@/lib/signupRef";

/** ANL-01: keeps where the visitor came from for the signup (see `lib/signupRef.ts`). Renders nothing. */
export default function RefCapture() {
  useEffect(() => {
    const store = browserStore();
    if (store) rememberRef(window.location.search, store, Date.now(), document.referrer, window.location.hostname);
  }, []);
  return null;
}
