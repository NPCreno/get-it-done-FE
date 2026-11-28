import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * R1 the logo tile (boards 01, 02, 07): a 30 px `accent-fill` tile, 8 px radius, with a tick in `on-accent`.
 * Decorative: the link or heading around it carries the name.
 */
export function LogoTile({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-accent-fill text-on-accent", className)}>
      <Check className="size-5" strokeWidth={2} />
    </span>
  );
}
