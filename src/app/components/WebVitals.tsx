"use client";
import { useReportWebVitals } from "next/web-vitals";
import { VITAL_NAMES, VITALS_PATH } from "@/lib/vitals";

type Metric = Parameters<Parameters<typeof useReportWebVitals>[0]>[0];

function send(metric: Metric) {
  if (!(VITAL_NAMES as readonly string[]).includes(metric.name)) return;
  const body = JSON.stringify({
    name: metric.name,
    value: metric.value,
    rating: metric.rating,
    nav: metric.navigationType,
    page: window.location.pathname,
  });
  // A beacon survives the page being closed (LCP, CLS and INP are often reported on hide).
  if (!navigator.sendBeacon?.(VITALS_PATH, new Blob([body], { type: "application/json" }))) {
    void fetch(VITALS_PATH, { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  }
}

/** PERF-03: reports Core Web Vitals from real visits (production builds only). Renders nothing. */
export default function WebVitals() {
  useReportWebVitals(process.env.NODE_ENV === "production" ? send : () => {});
  return null;
}
