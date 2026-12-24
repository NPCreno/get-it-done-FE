"use client";
import { Suspense } from "react";
import FeedbackView from "@/app/components/feedback/FeedbackView";

export default function FeedbackPage() {
  // The page it came from lives in `?from=` (useSearchParams).
  return (
    <Suspense fallback={null}>
      <FeedbackView />
    </Suspense>
  );
}
