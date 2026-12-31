"use client";
import * as React from "react";
import { Check, CircleAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ToastContent } from "@/hooks/toastController";
import { Button } from "./button";
import { LAYER } from "./layers";

/**
 * R1 kit toast (board 02): a raised card (elevation 1, 14 px radius), 12/12/12/16 px padding, an icon, the
 * sentence and an optional small ghost action (Undo / Retry). Success is a polite status with a `success` tick;
 * an error is an alert with an `error` icon. The host decides where it sits (see ToastHost).
 */
export interface ToastViewProps {
  toast: ToastContent;
  exiting?: boolean;
  onAction?: () => void;
  onSecond?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  className?: string;
}

const ICON = {
  success: { Icon: Check, cls: "text-success" },
  error: { Icon: CircleAlert, cls: "text-error" },
  warning: { Icon: TriangleAlert, cls: "text-warning" },
} as const;

/** Classes for the enter and exit motion (board 01: toast in at `duration-base`); reduced motion only fades. */
export function toastMotionClasses(exiting: boolean): string {
  return exiting
    ? "animate-out fade-out-0 slide-out-to-bottom-2 motion-reduce:slide-out-to-bottom-0 duration-base fill-mode-forwards"
    : "animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:slide-in-from-bottom-0 duration-base ease-in-soft";
}

export function ToastView({ toast, exiting = false, onAction, onSecond, onPause, onResume, className }: ToastViewProps) {
  const { Icon, cls } = ICON[toast.tone];
  return (
    <div
      role={toast.tone === "success" ? "status" : "alert"}
      onPointerEnter={onPause}
      onPointerLeave={onResume}
      onFocus={onPause}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onResume?.();
      }}
      className={cn(
        "pointer-events-auto flex w-full max-w-[420px] items-center gap-3 rounded-card border border-border bg-surface-raised py-3 pl-4 pr-3",
        "font-body text-sm leading-5 text-primary shadow-raised",
        toastMotionClasses(exiting),
        className
      )}
    >
      <Icon aria-hidden="true" strokeWidth={2} className={cn("size-5 shrink-0", cls)} />
      <span className="flex-1">
        {toast.title}
        {toast.description ? <span className="mt-0.5 block text-secondary">{toast.description}</span> : null}
      </span>
      {toast.action ? (
        <Button variant="ghost" size="sm" onClick={onAction}>
          {toast.action.label}
        </Button>
      ) : null}
      {toast.second ? (
        <Button variant="ghost" size="sm" onClick={onSecond} className="-ml-2">
          {toast.second.label}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Where the toast sits: bottom-centre above the safe area on a phone, bottom-right from 768 px (board 02).
 * Kept as a constant so the shell test can pin it.
 */
export const TOAST_REGION_CLASSES =
  `pointer-events-none fixed inset-x-4 bottom-[calc(16px+env(safe-area-inset-bottom))] ${LAYER.toast} flex justify-center md:inset-x-auto md:bottom-6 md:right-6 md:justify-end`;
