"use client";
import * as React from "react";
import { X } from "lucide-react";
import { Dialog as Root, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/app/components/shadcn/dialog";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/*
 * R1 kit overlays (board 02 "Dialog, sheet, toast"): elevation 2 (`shadow-overlay`) over the `scrim`.
 * Both are Radix Dialog (focus trap, Esc, focus back to the opener); motion is board 01's `duration-slow`
 * (320 ms), and reduced motion keeps only the fade.
 */

const OVERLAY_MOTION =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-slow";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** The button row, right-aligned (Cancel / confirm). */
  footer?: React.ReactNode;
  className?: string;
  /** Focused when the dialog opens (the confirm dialog focuses "Keep it", so Enter never deletes). */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}

/** A card dialog: 24 px padding, 12 px gaps, the heading (20/26), a `text-secondary` description, the footer. */
export function Dialog({ open, onOpenChange, title, description, children, footer, className, initialFocusRef }: DialogProps) {
  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName={cn("fixed inset-0 z-50 grid place-items-center bg-scrim p-4", OVERLAY_MOTION)}
        onOpenAutoFocus={(e) => {
          if (!initialFocusRef?.current) return;
          e.preventDefault();
          initialFocusRef.current.focus();
        }}
        className={cn(
          "flex w-full max-w-md flex-col gap-3 rounded-card border border-border bg-surface-raised p-6 text-primary shadow-overlay",
          "data-[state=open]:animate-in data-[state=open]:zoom-in-[.98] motion-reduce:data-[state=open]:zoom-in-100 duration-slow",
          className
        )}
      >
        <DialogTitle className="font-heading text-xl leading-[26px] tracking-[-.01em] [font-weight:var(--w-heading)]">{title}</DialogTitle>
        {description ? (
          <DialogDescription className="font-body text-sm leading-5 text-secondary">{description}</DialogDescription>
        ) : (
          <DialogDescription className="sr-only">{title}</DialogDescription>
        )}
        {children}
        {footer ? <div className="mt-2 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </DialogContent>
    </Root>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: React.ReactNode;
  /** "Keep it" on board 02. */
  cancelLabel?: string;
  /** "Delete project" on board 02. */
  confirmLabel: string;
  onConfirm: () => void;
  /** The destructive confirm (red). Defaults to true. */
  destructive?: boolean;
  pending?: boolean;
}

/** The destructive confirm layout: a ghost "Keep it" (focused first, so Enter never deletes) and the red action. */
export function ConfirmDialog({ open, onOpenChange, title, body, cancelLabel = "Keep it", confirmLabel, onConfirm, destructive = true, pending }: ConfirmDialogProps) {
  const keep = React.useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      initialFocusRef={keep}
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={body}
      footer={
        <>
          <DialogClose asChild>
            <Button ref={keep} variant="ghost">
              {cancelLabel}
            </Button>
          </DialogClose>
          <Button variant={destructive ? "destructive" : "primary"} onClick={onConfirm} disabled={pending}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The dialog's accessible name ("Menu"). */
  label: string;
  /** The row at the top, left of the close button (the logo on board 07, "Menu" on board 02). */
  header: React.ReactNode;
  children: React.ReactNode;
  closeLabel?: string;
  id?: string;
  /** "close": focus the close button on open (board 07 draws it focused); default: the first link. */
  initialFocus?: "close" | "first";
  /** RD-6: "right" is board 13's marketing menu (320 px from the right); default: board 07's left sheet. */
  side?: "left" | "right";
  /** Portal target (RD-6: inside the marketing wrapper, so its own theme and mode apply). Default: document.body. */
  container?: HTMLElement | null;
  /** Called before focus returns to the opener; `preventDefault()` keeps the default from running. */
  onCloseAutoFocus?: (event: Event) => void;
  /** Extra classes on the sheet (merged last). */
  className?: string;
}

const SHEET_SIDE = {
  left: "inset-y-0 left-0 w-[300px] rounded-r-card data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left motion-reduce:data-[state=open]:slide-in-from-left-0 motion-reduce:data-[state=closed]:slide-out-to-left-0",
  right: "inset-y-0 right-0 w-[320px] rounded-l-card data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right motion-reduce:data-[state=open]:slide-in-from-right-0 motion-reduce:data-[state=closed]:slide-out-to-right-0",
} as const;

/**
 * The left sheet: 300 px, `surface-raised`, the 14 px card radius on its open edge, 12 px padding (16 at the
 * bottom), a 44 px close button top-right. Slides in from the left in 320 ms; reduced motion only fades.
 */
export function Sheet({ open, onOpenChange, label, header, children, closeLabel = "Close menu", id, initialFocus = "first", side = "left", container, onCloseAutoFocus, className }: SheetProps) {
  const closeRef = React.useRef<HTMLButtonElement>(null);
  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id={id}
        aria-describedby={undefined}
        container={container}
        onCloseAutoFocus={onCloseAutoFocus}
        onOpenAutoFocus={(e) => {
          if (initialFocus !== "close" || !closeRef.current) return;
          e.preventDefault();
          closeRef.current.focus();
        }}
        overlayClassName={cn("fixed inset-0 z-50 bg-scrim", OVERLAY_MOTION)}
        className={cn(
          "fixed flex max-w-[calc(100vw-48px)] flex-col gap-1 bg-surface-raised px-3 pb-4 pt-3 text-primary shadow-overlay",
          "data-[state=open]:animate-in data-[state=closed]:animate-out duration-slow ease-in-soft motion-reduce:data-[state=open]:fade-in-0",
          SHEET_SIDE[side],
          className
        )}
      >
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <div className="flex items-center justify-between pl-1">
          {header}
          <DialogClose asChild>
            <Button ref={closeRef} variant="ghost" size="icon" aria-label={closeLabel}>
              <X aria-hidden="true" strokeWidth={2} />
            </Button>
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </Root>
  );
}
