"use client";
import { use } from "react";
import TaggedView from "@/app/components/tags/TaggedView";

/** FEAT-26: every task with one tag. Protected like every signed-in page. */
export default function TaggedPage({ params }: { params: Promise<{ tagId: string }> }) {
  return <TaggedView tagId={use(params).tagId} />;
}
