"use client";
import * as React from "react";
import { CircleAlert, Loader2, LogOut, Trash2, X } from "lucide-react";
import { Dialog as Root, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/app/components/shadcn/dialog";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { LAYER } from "./layers";

/*
 * R1 kit overlays (board 02 "Dialog, sheet, toast"): elevation 2 (`shadow-overlay`) over the `scrim`.
 * Both are Radix Dialog (focus trap, Esc, focus back to the opener); motion is board 01's `duration-slow`
 * (320 ms), and reduced motion keeps only the fade.
 */

/*
 * UX-06c: the scrolling middle of a dialog. It keeps the card's gap between its children, and pads 4 px so
 * focus rings are not clipped by the scroll box.
 */
const SCROLL_BODY =
  "-mx-1 -my-1 flex min-h-0 flex-col overflow-y-auto px-1 py-1 [gap:inherit] [@media(max-height:480px)]:min-h-fit [@media(max-height:480px)]:overflow-visible";
/*
 * UX-06c: the card is capped at the screen's height. Normally only its middle scrolls; on a screen 480 px tall
 * or less the middle keeps its full height and the whole card scrolls instead, so nothing is squeezed away.
 */
const SCROLL_CARD = "max-h-[calc(100dvh-2rem)] overflow-y-auto";

/*
 * UX-06c: a confirm sits above every panel that can open one (the chat panel and its dialogs), so it is never
 * drawn behind its opener. ARCH-03: the levels live in `layers.ts`.
 */
const CONFIRM_LAYER = LAYER.confirm;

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
  /** Where the focus goes on closing, when the button that opened it may be gone (call `preventDefault`). */
  onCloseAutoFocus?: (event: Event) => void;
}

/** A card dialog: 24 px padding, 12 px gaps, the heading (20/26), a `text-secondary` description, the footer. */
export function Dialog({ open, onOpenChange, title, description, children, footer, className, initialFocusRef, onCloseAutoFocus }: DialogProps) {
  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName={cn("fixed inset-0 grid place-items-center bg-scrim p-4", LAYER.dialog, OVERLAY_MOTION)}
        onOpenAutoFocus={(e) => {
          if (!initialFocusRef?.current) return;
          e.preventDefault();
          initialFocusRef.current.focus();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
        className={cn(
          "flex w-full max-w-md flex-col gap-3 rounded-card border border-border bg-surface-raised p-6 text-primary shadow-overlay",
          "data-[state=open]:animate-in data-[state=open]:zoom-in-[.98] motion-reduce:data-[state=open]:zoom-in-100 duration-slow",
          SCROLL_CARD,
          className
        )}
      >
        <DialogTitle className="shrink-0 font-heading text-xl leading-[26px] tracking-[-.01em] [font-weight:var(--w-heading)]">{title}</DialogTitle>
        {description ? (
          <DialogDescription className="font-body text-sm leading-5 text-secondary">{description}</DialogDescription>
        ) : (
          <DialogDescription className="sr-only">{title}</DialogDescription>
        )}
        {/* UX-06c: on a short screen the body scrolls and the title and buttons stay in view. */}
        {children ? <div className={SCROLL_BODY}>{children}</div> : null}
        {footer ? <div className="mt-2 flex shrink-0 flex-wrap justify-end gap-2">{footer}</div> : null}
      </DialogContent>
    </Root>
  );
}

export interface ConfirmChoice {
  value: string;
  label: string;
  /** One line under the label ("Other repeats stay on your lists."). */
  detail?: string;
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
  /**
   * UX-06: the thing that goes, shown in its own card under the body ("Task" · "Buy milk"), so the
   * dialog says exactly what it removes.
   */
  subject?: { kind: string; name: string };
  /** UX-06: the small print above the buttons. Destructive dialogs default to "You can't undo this." */
  note?: string | null;
  /** UX-06: the mark in the top-left disc. Destructive dialogs default to the bin; "leave" is a door. */
  icon?: "trash" | "leave" | "none";
  /** UX-06: options picked before confirming (a recurring task's "this one or all"). */
  choices?: {
    legend: string;
    options: ConfirmChoice[];
    value: string;
    onValueChange: (value: string) => void;
  };
}

export const CANNOT_UNDO = "You can't undo this.";
/** FEAT-21: the small print of a delete that goes to the trash (tasks, repeating tasks, projects). */
export const TRASH_NOTE = "It stays in Trash for 30 days, so you can restore it.";
const SUBJECT_MAX = 80;

/** UX-06c: the subject's whole name (what a screen reader hears), "Untitled" when blank. */
export function subjectFullName(name: string): string {
  return name.trim() || "Untitled";
}

/** UX-06: the subject card's name, cut at 80 characters (the card only; the description reads it whole). */
export function subjectName(name: string): string {
  const t = subjectFullName(name);
  return t.length > SUBJECT_MAX ? `${t.slice(0, SUBJECT_MAX)}…` : t;
}

/** A 48 px disc in a wash of the danger colour (mixed into the raised surface, so it suits every theme and mode). */
const DANGER_DISC =
  "grid size-12 shrink-0 place-items-center rounded-full text-error [background:color-mix(in_srgb,var(--error)_14%,var(--surface-raised))] [box-shadow:0_0_0_6px_color-mix(in_srgb,var(--error)_6%,transparent)]";

/**
 * The destructive confirm (UX-06 redesign of board 02's): a danger disc with the action's mark, the title and
 * body on the left, the item that goes in a sunken card with a danger edge, optional choices, the "can't undo"
 * line, then the buttons. "Keep it" is focused first, so Enter never deletes. Below 480 px the buttons stack at
 * full width, the action on top; from 480 they sit right-aligned on one row.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  cancelLabel = "Keep it",
  confirmLabel,
  onConfirm,
  destructive = true,
  pending,
  subject,
  note,
  icon,
  choices,
}: ConfirmDialogProps) {
  const keep = React.useRef<HTMLButtonElement>(null);
  const choiceName = React.useId();
  const mark = icon ?? (destructive ? "trash" : "none");
  const smallPrint = note === undefined ? (destructive ? CANNOT_UNDO : null) : note;
  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName={cn("fixed inset-0 grid place-items-center bg-scrim p-4", CONFIRM_LAYER, OVERLAY_MOTION)}
        onOpenAutoFocus={(e) => {
          if (!keep.current) return;
          e.preventDefault();
          keep.current.focus();
        }}
        className={cn(
          "relative flex w-full max-w-[440px] flex-col gap-4 rounded-card border border-border bg-surface-raised p-6 text-primary shadow-overlay",
          "data-[state=open]:animate-in data-[state=open]:zoom-in-[.98] motion-reduce:data-[state=open]:zoom-in-100 duration-slow",
          SCROLL_CARD
        )}
      >
        {destructive ? <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-error" /> : null}
        <div className="flex shrink-0 items-start gap-4">
          {mark !== "none" ? (
            <span aria-hidden="true" className={DANGER_DISC}>
              {mark === "leave" ? <LogOut className="size-6" strokeWidth={2} /> : <Trash2 className="size-6" strokeWidth={2} />}
            </span>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5">
            <DialogTitle className="font-heading text-xl leading-[26px] tracking-[-.01em] [font-weight:var(--w-heading)]">{title}</DialogTitle>
            <DialogDescription className="font-body text-sm leading-5 text-secondary">
              {body}
              {/* UX-06c: the item's name is part of what's announced on open (the card below is visual). */}
              {subject ? <span className="sr-only"> {`${subject.kind}: ${subjectFullName(subject.name)}`}</span> : null}
            </DialogDescription>
          </div>
        </div>

        {subject || choices || smallPrint ? (
          <div className={SCROLL_BODY}>
            {subject ? (
              <div aria-hidden="true" className="flex min-w-0 flex-col gap-0.5 rounded-field border border-border bg-surface-sunken py-2.5 pl-3.5 pr-3 [border-left:3px_solid_var(--error)]">
                <span className="font-body text-xs font-bold uppercase leading-4 tracking-[.06em] text-secondary">{subject.kind}</span>
                <span className="line-clamp-2 break-words font-body text-sm font-bold leading-5 text-primary">{subjectName(subject.name)}</span>
              </div>
            ) : null}

            {choices ? (
              <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
                <legend className="sr-only">{choices.legend}</legend>
                {choices.options.map((o) => {
                  const on = o.value === choices.value;
                  return (
                    <label
                      key={o.value}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-field border p-3 transition-colors duration-fast",
                        "has-[:focus-visible]:[outline-style:solid] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus-ring",
                        on ? "border-error [background:color-mix(in_srgb,var(--error)_8%,var(--surface-raised))]" : "border-border-strong hover:bg-surface-sunken"
                      )}
                    >
                      <input
                        type="radio"
                        name={choiceName}
                        value={o.value}
                        checked={on}
                        onChange={() => choices.onValueChange(o.value)}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2",
                          on ? "border-error" : "border-border-strong"
                        )}
                      >
                        {on ? <span className="size-2.5 rounded-full bg-error" /> : null}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="font-body text-sm font-bold leading-5 text-primary">{o.label}</span>
                        {o.detail ? <span className="font-body text-sm leading-5 text-secondary">{o.detail}</span> : null}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            ) : null}

            {smallPrint ? (
              <p className="flex items-center gap-1.5 font-body text-xs leading-4 text-secondary">
                <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2} />
                {smallPrint}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-1 flex shrink-0 flex-col-reverse gap-2 min-[480px]:flex-row min-[480px]:justify-end">
          <DialogClose asChild>
            <Button ref={keep} variant="ghost" className="w-full min-[480px]:w-auto">
              {cancelLabel}
            </Button>
          </DialogClose>
          <Button
            variant={destructive ? "destructive" : "primary"}
            onClick={onConfirm}
            disabled={pending}
            aria-busy={pending || undefined}
            className="w-full min-[480px]:w-auto"
          >
            {pending ? (
              <Loader2 aria-hidden="true" className="animate-spin" />
            ) : destructive && mark === "trash" ? (
              <Trash2 aria-hidden="true" strokeWidth={2} />
            ) : null}
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Root>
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
  side?: "left" | "right" | "bottom";
  /** FEAT-23: words instead of the close button's cross ("Done"). */
  closeText?: string;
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
  bottom: "inset-x-0 bottom-0 max-h-[85dvh] w-full overflow-y-auto rounded-t-card pb-[max(16px,env(safe-area-inset-bottom))] data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom motion-reduce:data-[state=open]:slide-in-from-bottom-0 motion-reduce:data-[state=closed]:slide-out-to-bottom-0",
} as const;

/**
 * The left sheet: 300 px, `surface-raised`, the 14 px card radius on its open edge, 12 px padding (16 at the
 * bottom), a 44 px close button top-right. Slides in from the left in 320 ms; reduced motion only fades.
 */
export function Sheet({ open, onOpenChange, label, header, children, closeLabel = "Close menu", id, initialFocus = "first", side = "left", closeText, container, onCloseAutoFocus, className }: SheetProps) {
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
        overlayClassName={cn("fixed inset-0 bg-scrim", LAYER.dialog, OVERLAY_MOTION)}
        className={cn(
          "fixed flex flex-col gap-1 bg-surface-raised px-3 pb-4 pt-3 text-primary shadow-overlay",
          "data-[state=open]:animate-in data-[state=closed]:animate-out duration-slow ease-in-soft motion-reduce:data-[state=open]:fade-in-0",
          side !== "bottom" && "max-w-[calc(100vw-48px)]",
          SHEET_SIDE[side],
          className
        )}
      >
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <div className="flex items-center justify-between pl-1">
          {header}
          <DialogClose asChild>
            {closeText ? (
              <Button ref={closeRef} variant="ghost">
                {closeText}
              </Button>
            ) : (
              <Button ref={closeRef} variant="ghost" size="icon" aria-label={closeLabel}>
                <X aria-hidden="true" strokeWidth={2} />
              </Button>
            )}
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </Root>
  );
}
