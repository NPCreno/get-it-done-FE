"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { LAYER } from "@/app/components/ui/layers";
import { TIP_MS, TIP_QUIET_MS, readUse, saveUse, tipIsDue, withMouse, withTip } from "@/lib/keyTips";
import { useSetShortcuts } from "@/lib/query/shortcuts";
import { isCovered, keyText, keysNow } from "@/lib/shortcutStore";
import { actionOf, isTyping, type ShortcutId } from "@/lib/shortcutRules";
import { cn } from "@/lib/utils";

const HOVER_MS = 600;
/** A tip that found no quiet moment by then isn't shown. */
const STALE_MS = 60_000;
const FADE_MS = 200;
/** Dark on a light page, light on a dark one. */
const PILL = "bg-[var(--text-primary)] text-[var(--surface-raised)]";
const KBD = "rounded-[5px] border border-current px-1.5 font-body text-xs leading-[18px]";
const TOOLTIP_ID = "key-tooltip";

interface Hint {
  el: HTMLElement;
  id: ShortcutId;
  text: string;
  key: string;
}
/** Buttons with a key say so with `data-key`; what they do now, when it isn't the action's name, with `data-key-text`. */
const keyedOf = (t: EventTarget | null): HTMLElement | null => {
  const el = (t as HTMLElement | null)?.closest?.<HTMLElement>("[data-key]") ?? null;
  return el && !el.closest("[role=menu]") ? el : null;
};
const hintOf = (el: HTMLElement): Hint | null => {
  const id = el.dataset.key as ShortcutId;
  const key = keyText(id);
  return key ? { el, id, key, text: el.dataset.keyText || actionOf(id).label } : null;
};

/** FEAT-34: the tooltip with a button's key, and the tip after the same click three times in a week. */
export default function KeyTips({ userId }: { userId: string }) {
  return (
    <>
      <Tooltip />
      <Tip userId={userId} />
    </>
  );
}

function Tooltip() {
  const [hint, setHint] = useState<Hint | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over: HTMLElement | null = null;
    const hide = () => {
      clearTimeout(timer);
      over = null;
      setHint(null);
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = keyedOf(e.target);
      if (el === over) return;
      hide();
      if (!el) return;
      over = el;
      timer = setTimeout(() => el.isConnected && setHint(hintOf(el)), HOVER_MS);
    };
    const onFocus = (e: FocusEvent) => {
      const el = keyedOf(e.target);
      if (!el || el !== e.target || !el.matches(":focus-visible")) return;
      hide();
      setHint(hintOf(el));
    };
    document.addEventListener("pointerover", onOver);
    document.addEventListener("focusin", onFocus);
    const gone = ["focusout", "pointerdown", "keydown", "scroll"] as const;
    gone.forEach((n) => document.addEventListener(n, hide, true));
    return () => {
      hide();
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("focusin", onFocus);
      gone.forEach((n) => document.removeEventListener(n, hide, true));
    };
  }, []);

  useLayoutEffect(() => {
    const tip = box.current;
    if (!hint || !tip) return;
    const at = hint.el.getBoundingClientRect();
    const mine = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(at.left + at.width / 2 - mine.width / 2, window.innerWidth - mine.width - 8))}px`;
    tip.style.top = `${at.bottom + 6 + mine.height > window.innerHeight ? at.top - mine.height - 6 : at.bottom + 6}px`;
    tip.style.visibility = "visible";
    const had = hint.el.getAttribute("aria-describedby");
    hint.el.setAttribute("aria-describedby", had ? `${had} ${TOOLTIP_ID}` : TOOLTIP_ID);
    return () => {
      if (had) hint.el.setAttribute("aria-describedby", had);
      else hint.el.removeAttribute("aria-describedby");
    };
  }, [hint]);

  if (!hint) return null;
  return createPortal(
    <div ref={box} id={TOOLTIP_ID} role="tooltip" className={cn("pointer-events-none fixed left-0 top-0 flex items-center gap-2 rounded-control px-2.5 py-1.5 font-body text-[13px] leading-5 shadow-overlay", LAYER.toast, PILL)} style={{ visibility: "hidden" }}>
      <span aria-hidden="true">{hint.text}</span>
      <kbd aria-hidden="true" className={KBD}>
        {hint.key}
      </kbd>
      <span className="sr-only">{`shortcut ${hint.key}`}</span>
    </div>,
    document.body
  );
}

function Tip({ userId }: { userId: string }) {
  const [tip, setTip] = useState<{ id: ShortcutId; key: string } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  const save = useSetShortcuts();

  useEffect(() => {
    let wait: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      clearInterval(wait);
      wait = undefined;
    };
    const onClick = (e: MouseEvent) => {
      // A key or a script clicks with detail 0.
      if (!e.isTrusted || !e.detail || (e as PointerEvent).pointerType === "touch") return;
      const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("[data-key]");
      const id = el?.dataset.key as ShortcutId | undefined;
      if (!id) return;
      const since = Date.now();
      const counted = withMouse(readUse(userId), id, since);
      saveUse(userId, counted);
      if (!keysNow().shortcuts.tips || !tipIsDue(counted, id, keysNow().keys, since)) return;
      stop();
      let quiet = 0;
      wait = setInterval(() => {
        const now = Date.now();
        if (document.querySelector("[data-toast-region]")) quiet = now + TIP_QUIET_MS;
        if (now - since > STALE_MS) return stop();
        if (now < quiet || isCovered() || isTyping(document.activeElement)) return;
        stop();
        const key = keyText(id);
        const u = readUse(userId);
        if (!key || !keysNow().shortcuts.tips || !tipIsDue(u, id, keysNow().keys, now)) return;
        saveUse(userId, withTip(u, id, now));
        setLeaving(false);
        setTip({ id, key });
      }, 700);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      stop();
      document.removeEventListener("click", onClick, true);
    };
  }, [userId]);

  useEffect(() => {
    if (!tip || held) return;
    const t = setTimeout(() => setLeaving(true), TIP_MS);
    return () => clearTimeout(t);
  }, [tip, held]);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setTip(null), FADE_MS);
    return () => clearTimeout(t);
  }, [leaving]);

  const close = () => {
    setHeld(false);
    setLeaving(true);
  };
  const button = "min-h-9 shrink-0 text-inherit hover:bg-transparent hover:underline";
  return (
    <div role="status" className={cn("pointer-events-none fixed inset-x-4 bottom-6 flex justify-center", LAYER.toast)}>
      {tip ? (
        <div
          data-key-tip=""
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className={cn("pointer-events-auto flex max-w-full items-center gap-1 rounded-full py-1 pl-4 pr-1 font-body text-sm leading-5 shadow-overlay transition-opacity duration-200", PILL, leaving && "opacity-0")}
        >
          <p className="mr-1">
            <b>Nice.</b> Next time, press <kbd className={KBD}>{tip.key}</kbd> to {actionOf(tip.id).tip}.
          </p>
          <Button
            variant="ghost"
            size="sm"
            className={button}
            onClick={() => {
              save.mutate({ ...keysNow().shortcuts, tips: false });
              close();
            }}
          >
            No more tips
          </Button>
          <Button variant="ghost" size="icon" aria-label="Close tip" className={cn(button, "size-9")} onClick={close}>
            <X aria-hidden="true" strokeWidth={2} className="size-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
