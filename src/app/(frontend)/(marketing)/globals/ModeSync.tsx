"use client";
import { useLayoutEffect } from "react";
import { applyDeviceMode, DEVICE_DARK_QUERY } from "../modeScript";

/**
 * Keeps the marketing wrapper's `data-mode` on the device's mode: set on mount (a client navigation doesn't run
 * the inline script) and on every change of the media query. Never reads or writes the visitor's theme.
 */
export default function ModeSync() {
  useLayoutEffect(() => {
    const root = document.querySelector<HTMLElement>(".mk-root");
    const mm = (q: string) => window.matchMedia(q);
    applyDeviceMode(root, mm);
    const query = window.matchMedia(DEVICE_DARK_QUERY);
    const onChange = () => applyDeviceMode(root, mm);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return null;
}
