"use client";
import { useSyncExternalStore } from "react";
import { TOAST_REGION_CLASSES, ToastView } from "@/app/components/ui/toast";
import type { ToastController } from "@/hooks/toastController";

/**
 * R1: the page's toast, drawn with the kit (board 02): bottom-right on desktop, bottom-centre above the safe
 * area on a phone, 5 s, paused while the pointer is over it or focus is inside it, an optional Undo / Retry.
 */
export default function ToastHost({ controller }: { controller: ToastController }) {
  const { toast, exiting, id } = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  if (!toast) return null;
  return (
    <div className={TOAST_REGION_CLASSES} data-toast-region="">
      <ToastView key={id} toast={toast} exiting={exiting} onAction={() => controller.act()} onSecond={() => controller.act("second")} onPause={controller.pause} onResume={controller.resume} />
    </div>
  );
}
