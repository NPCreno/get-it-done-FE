"use client";
import { Plus } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { QUICK_COPY } from "@/lib/quickAdd";
import { cn } from "@/lib/utils";
import { useOpenQuickAdd } from "./quickAddContext";

/** The Today and project headers' "Quick add  N". Phones have the round + instead (`QuickAddProvider`). */
export default function QuickAddButton({ className }: { className?: string }) {
  const open = useOpenQuickAdd();
  if (!open) return null;
  return (
    <Button
      className={cn("hidden min-h-12 shrink-0 rounded-full md:inline-flex", className)}
      aria-label={QUICK_COPY.label}
      aria-keyshortcuts="N"
      onClick={open}
    >
      <Plus aria-hidden="true" strokeWidth={2} />
      {QUICK_COPY.label}
      <kbd aria-hidden="true" className="font-body text-xs font-medium">
        N
      </kbd>
    </Button>
  );
}
