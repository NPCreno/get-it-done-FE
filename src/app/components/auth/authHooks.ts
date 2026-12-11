"use client";
import { useEffect, useRef, useState } from "react";
import { resetNoticeText } from "@/lib/recoveryCodes";
import { currentNext, withNext } from "@/lib/safeNext";

/**
 * The log in / sign up link, keeping a validated `next` (FEAT-07d) so a visitor from the consent page still
 * gets back to it. The query string is read after mount, so the server and the first client render agree.
 */
export function useNextAwareHref(path: "/login" | "/signup"): string {
  const [href, setHref] = useState<string>(path);
  useEffect(() => {
    setHref(withNext(path, currentNext()));
  }, [path]);
  return href;
}

/** After a submit that failed validation, focus the first invalid field. */
export function useFocusFirstInvalid(submitCount: number, isSubmitting: boolean, isValid: boolean) {
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (submitCount > 0 && !isSubmitting && !isValid) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
    // Only when a submit attempt finishes, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitCount, isSubmitting]);
  return formRef;
}

/** Focus the alert each time a submit fails (`failures` counts them), so it is read and seen. */
export function useFocusOnFailure(failures: number) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (failures > 0) ref.current?.focus();
  }, [failures]);
  return ref;
}

/**
 * FEAT-12: the login page's success alert after a reset (`/login?reset=1&left=N`), or null. Read after mount,
 * so the server and the first client render agree.
 */
export function useResetNotice(): string | null {
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNotice(resetNoticeText(params.get("reset"), params.get("left")));
  }, []);
  return notice;
}
