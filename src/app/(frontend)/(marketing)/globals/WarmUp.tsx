"use client";
import { useEffect } from "react";
import { serverWake } from "@/lib/serverWake";

/** UX-03: most visitors read for a while before signing in; wake a sleeping backend now (once per tab per 10 min). */
export default function WarmUp() {
  useEffect(() => {
    serverWake.warmUp();
  }, []);
  return null;
}
