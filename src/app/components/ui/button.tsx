import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * R1 kit Button (board 02 "Button"). Variants primary, secondary, ghost, destructive; sizes lg 52, md 44,
 * sm 36 (the sm hit area is padded to 44 by a transparent ::before), icon 44 × 44. Radius `rounded-control`,
 * type `font-btn` (Calm: Poppins 600 16). Focus: a 2 px `focus-ring` outline, offset 2. Disabled: 45 % opacity.
 */
export const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control border border-transparent",
    "font-btn [font-weight:var(--w-btn)] leading-none no-underline cursor-pointer select-none",
    "transition-colors duration-fast ease-in-soft",
    "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
    "disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45",
    "[&_svg]:size-5 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        primary: "bg-accent-fill text-on-accent enabled:hover:bg-accent-fill-hover",
        secondary: "bg-surface-raised text-primary border-border-strong [border-width:var(--bw-field)] enabled:hover:bg-surface-sunken",
        ghost: "bg-transparent text-primary enabled:hover:bg-surface-sunken",
        destructive: "bg-error text-on-error enabled:hover:opacity-90",
        // R3: board 09's "Show 4 more": a borderless accent-text button, no padding of its own.
        text: "bg-transparent text-accent-text !px-0 enabled:hover:underline",
      },
      size: {
        lg: "min-h-[52px] px-6 [font-size:var(--fs-btn)]",
        md: "min-h-11 px-[18px] [font-size:var(--fs-btn)]",
        // 36 px tall; the ::before reaches 4 px above and below, so the target is 44 px.
        sm: "min-h-9 px-3 text-sm before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
        icon: "size-11 p-0 [font-size:var(--fs-btn)]",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render the child element (a Next `<Link>`, say) with the button's look. */
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...(asChild ? {} : { type: type ?? "button" })}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
