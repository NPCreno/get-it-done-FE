import { FileText } from "lucide-react";
import { checklistCount, descriptionSays, hasWords } from "@/lib/descriptionMark";
import { cn } from "@/lib/utils";

/** FEAT-30: the small page after a title, and on a card its checklist's "1/3". Nothing without a description. */
export function DescriptionMark({ text, count = false, className }: { text: string | null | undefined; count?: boolean; className?: string }) {
  if (!text || !hasWords(text)) return null;
  const checks = count ? checklistCount(text) : null;
  const says = count ? descriptionSays(text) : "Has description";
  return (
    <span role="img" aria-label={says} title={says} className={cn("inline-flex shrink-0 items-center gap-1 text-secondary", className)}>
      <FileText aria-hidden="true" strokeWidth={2} className={count ? "size-4" : "size-3.5"} />
      {checks ? <span aria-hidden="true" className="tabular-nums">{`${checks.done}/${checks.total}`}</span> : null}
    </span>
  );
}
