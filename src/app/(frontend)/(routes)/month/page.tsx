"use client";
import { Suspense } from "react";
import MonthReviewView from "@/app/components/month/MonthReviewView";

/** RD-5 "My month" (board 19). Protected like every page; the month lives in `?month=` (useSearchParams). */
export default function MonthPage() {
  return (
    <Suspense fallback={null}>
      <MonthReviewView />
    </Suspense>
  );
}
