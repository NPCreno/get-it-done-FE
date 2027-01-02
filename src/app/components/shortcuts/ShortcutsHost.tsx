"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NO_USE, knowsKeys, readUse, saveUse, withKeyUse, type KeyUse } from "@/lib/keyTips";
import { usePreferences } from "@/lib/query/preferences";
import { useSessionUserId } from "@/lib/query/queries";
import { claim, isCovered, keyboardSeen, keysNow, openSheet, pressed, setDesk, setKnows, setShortcuts, useDeskAwake, useKeys, whenUsed } from "@/lib/shortcutStore";
import { NO_CHANGES, isTyping } from "@/lib/shortcuts";
import { ShortcutsSchema } from "@/app/contracts/shortcuts";

const ShortcutsDesk = dynamic(() => import("./ShortcutsDesk"), { ssr: false });
const KeyTips = dynamic(() => import("./KeyTips"), { ssr: false });
const cacheKey = (userId: string) => `gid_shortcuts:${userId}`;

function cached(userId: string) {
  try {
    return ShortcutsSchema.safeParse(JSON.parse(localStorage.getItem(cacheKey(userId)) ?? "null")).data ?? null;
  } catch {
    return null;
  }
}

/** FEAT-34, on every signed-in page: my keys, "?" and Go to Today. What they open, and the tips, load when needed. */
export default function ShortcutsHost() {
  const userId = useSessionUserId();
  const prefs = usePreferences();
  const saved = prefs.data ? prefs.data.shortcuts : undefined;
  const router = useRouter();
  const { keyboard } = useKeys();
  const awake = useDeskAwake();
  const use = useRef<KeyUse>(NO_USE);

  // The last known keys apply at once; the account's own follow.
  useEffect(() => {
    if (!userId) return;
    if (saved === undefined) return setShortcuts(cached(userId) ?? NO_CHANGES);
    setShortcuts(saved ?? NO_CHANGES);
    try {
      localStorage.setItem(cacheKey(userId), JSON.stringify(saved));
    } catch {
      // Private mode: the next page waits for the account's keys.
    }
  }, [userId, saved]);

  useEffect(() => {
    if (!userId) return;
    use.current = readUse(userId);
    setKnows(knowsKeys(use.current));
    whenUsed((id) => {
      use.current = withKeyUse(readUse(userId), id);
      saveUse(userId, use.current);
      setKnows(knowsKeys(use.current));
    });
    setDesk(true);
    return () => {
      whenUsed(null);
      setDesk(false);
    };
  }, [userId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // An on-screen keyboard only shows in a field.
      if (e.isTrusted && e.code && !isTyping(e.target)) keyboardSeen();
      if (e.defaultPrevented) return;
      const id = pressed(e);
      if ((id !== "help" && id !== "today") || isCovered()) return;
      claim(e, id);
      if (id === "help") openSheet();
      else router.push("/dashboard");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [router]);

  // Tooltips and tips: once the page has settled, and only with a keyboard.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 1_500);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      {awake ? <ShortcutsDesk /> : null}
      {settled && keyboard && userId && keysNow().desk ? <KeyTips userId={userId} /> : null}
    </>
  );
}
