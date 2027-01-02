"use client";
import { useKeyText } from "@/lib/shortcutStore";
import type { ShortcutId } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";

/** An action's key at the end of a menu item. Nothing without a key or a keyboard. */
export function KeyHint({ id, className }: { id: ShortcutId; className?: string }) {
  const text = useKeyText(id);
  return text ? (
    <kbd aria-hidden="true" className={cn("font-body text-xs text-secondary", className)}>
      {text}
    </kbd>
  ) : null;
}

