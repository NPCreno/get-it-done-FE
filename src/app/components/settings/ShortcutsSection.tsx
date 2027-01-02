"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/app/components/ui/button";
import { Switch } from "@/app/components/ui/controls";
import { Input } from "@/app/components/ui/field";
import { ConfirmDialog } from "@/app/components/ui/overlay";
import type { Shortcuts } from "@/app/contracts/shortcuts";
import type { ToastController } from "@/hooks/toastController";
import { isUserFacing } from "@/lib/apiClient";
import { usePreferences } from "@/lib/query/preferences";
import { useSetShortcuts } from "@/lib/query/shortcuts";
import { settled } from "@/lib/query/unwrap";
import { keysNow, useKeys } from "@/lib/shortcutStore";
import {
  DEFAULT_KEYS,
  FIXED,
  GROUPS,
  SHORTCUT_COPY as COPY,
  actionOf,
  changedCount,
  checkKey,
  comboOf,
  findActions,
  isChanged,
  isSingle,
  refusedKey,
  showKey,
  swapped,
  withKey,
  type Action,
  type Check,
  type ShortcutGroup,
  type ShortcutId,
} from "@/lib/shortcutRules";
import { cn } from "@/lib/utils";
import { SettingsSection } from "./SettingsSection";

const CAP = "inline-block min-w-8 rounded-[6px] border border-border-strong bg-surface-sunken px-2 text-center font-body text-[13px] font-semibold leading-6";

/** FEAT-34 Settings › Shortcuts: the switches, and every key with a way to change it. Saved at once, with Undo. */
export default function ShortcutsSection({ toast }: { toast: ToastController }) {
  const prefs = usePreferences();
  const { shortcuts, keys, mac, keyboard } = useKeys();
  const save = useSetShortcuts();
  const heading = useRef<HTMLHeadingElement>(null);
  const [q, setQ] = useState("");
  const [listening, setListening] = useState<ShortcutId | null>(null);
  const [asking, setAsking] = useState(false);
  const ready = !!prefs.data;
  const base = useId();

  useEffect(() => {
    if (window.location.hash === "#shortcuts") heading.current?.scrollIntoView({ block: "start" });
  }, []);

  const put = async (next: Shortcuts, said?: string) => {
    const before = keysNow().shortcuts;
    if (said) toast.success(said, undefined, { label: "Undo", onAction: () => void put(before) });
    const r = await settled(save.mutateAsync(next));
    if (!r.ok && isUserFacing(r.failure)) toast.failure(r.failure, { label: "Retry", onAction: () => void put(next, said) });
  };
  const stop = (id: ShortcutId) => {
    setListening(null);
    requestAnimationFrame(() => document.getElementById(`${base}-${id}`)?.focus());
  };

  const changed = changedCount(keys);
  const found = findActions(q, keys, mac);
  const groups = (Object.keys(GROUPS) as ShortcutGroup[]).map((g) => ({ g, rows: found.filter((a) => a.group === g), fixed: q.trim() ? [] : FIXED.filter((f) => f.group === g) })).filter((x) => x.rows.length);

  return (
    <SettingsSection id="shortcuts" title={COPY.title} description="Your own keys for the things you do most. Only you have them." headingRef={heading} bodyClassName="gap-0">
      <SwitchRow
        id={`${base}-single`}
        title="Single-key shortcuts"
        description={shortcuts.single ? "Letters like D and F. Turn off for screen readers or voice control." : "Off: letters type nothing; combos still work."}
        checked={shortcuts.single}
        disabled={!ready}
        onChange={(single) => void put({ ...shortcuts, single })}
      />
      <SwitchRow id={`${base}-tips`} title="Tips" description="One tip at most a day" checked={shortcuts.tips} disabled={!ready} onChange={(tips) => void put({ ...shortcuts, tips })} />

      <div className="flex flex-col gap-4 border-t border-border pt-4">
        {keyboard ? null : <p className="rounded-card bg-surface-sunken px-4 py-3 text-sm leading-5 text-primary">{COPY.phone}</p>}
        <Input type="search" aria-label={COPY.find} placeholder={COPY.find} value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        {groups.length ? null : <p className="text-sm leading-5 text-secondary">{COPY.none}</p>}
        {groups.map(({ g, rows, fixed }) => (
          <div key={g}>
            <h3 id={`${base}-${g}`} className="pb-1.5 font-body text-sm font-bold leading-5">
              {GROUPS[g]}
            </h3>
            <ul aria-labelledby={`${base}-${g}`} className="rounded-card border border-border bg-surface-raised">
              {rows.map((a) => (
                <li key={a.id} className="border-t border-border py-1.5 pl-4 pr-2 first:border-t-0">
                  {listening === a.id ? (
                    <Recorder
                      action={a}
                      shortcuts={shortcuts}
                      mac={mac}
                      onCancel={() => stop(a.id)}
                      onRemove={keys[a.id] ? () => (stop(a.id), void put(withKey(shortcuts, a.id, null), `${a.label} has no key now`)) : null}
                      onPick={(combo) => {
                        stop(a.id);
                        if (combo !== keys[a.id]) void put(withKey(shortcuts, a.id, combo), `${a.label} is now ${showKey(combo, mac)}`);
                      }}
                      onSwap={(other) => {
                        stop(a.id);
                        void put(swapped(shortcuts, a.id, other), `${a.label} is now ${showKey(keys[other] as string, mac)}`);
                      }}
                    />
                  ) : (
                    <div className="flex min-h-11 items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="leading-6">{a.label}</p>
                        {isChanged(keys, a.id) ? (
                          <p className="text-[13px] leading-5 text-secondary">{DEFAULT_KEYS[a.id] ? `Changed from ${showKey(DEFAULT_KEYS[a.id] as string, mac)}` : "Added by you"}</p>
                        ) : null}
                      </div>
                      <KeyOf combo={keys[a.id]} mac={mac} off={!shortcuts.single} />
                      {keyboard ? (
                        <Button
                          id={`${base}-${a.id}`}
                          variant="text"
                          disabled={!ready}
                          aria-label={keys[a.id] ? `Change the key of ${a.label}` : `Add a key for ${a.label}`}
                          onClick={() => setListening(a.id)}
                          className="min-w-[76px] shrink-0"
                        >
                          {keys[a.id] ? "Change" : COPY.addKey}
                        </Button>
                      ) : null}
                    </div>
                  )}
                </li>
              ))}
              {fixed.map((f) => (
                <li key={f.label} className="flex min-h-[57px] items-center gap-3 border-t border-border py-1.5 pl-4 pr-2">
                  <span className="min-w-0 flex-1 leading-6">{f.label}</span>
                  <kbd className={CAP}>{showKey(f.key, mac)}</kbd>
                  {keyboard ? <span className="min-w-[76px] shrink-0 text-center text-[13px] leading-5 text-secondary">Always on</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1 basis-64 text-sm leading-5 text-secondary">Keys follow you to every device you sign in on. {mac ? "Showing ⌘; on Windows, Ctrl." : "Showing Ctrl; on a Mac, ⌘."}</p>
          {keyboard ? (
            <Button variant="secondary" disabled={!ready || !changed} onClick={() => setAsking(true)}>
              Reset all to default
            </Button>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={COPY.resetAsk}
        body={COPY.resetBody(changed)}
        cancelLabel="Cancel"
        confirmLabel="Reset"
        destructive={false}
        onConfirm={() => {
          setAsking(false);
          void put({ ...shortcuts, keys: {} }, "Shortcuts reset");
        }}
      />
    </SettingsSection>
  );
}

function KeyOf({ combo, mac, off }: { combo: string | null; mac: boolean; off: boolean }) {
  if (!combo) return <span className="text-sm leading-5 text-secondary">{COPY.noKey}</span>;
  const quiet = off && isSingle(combo);
  return (
    <>
      {quiet ? <span className="text-[13px] leading-5 text-secondary">Off</span> : null}
      <kbd className={cn(CAP, quiet && "border-dashed bg-transparent font-normal text-secondary")}>{showKey(combo, mac)}</kbd>
    </>
  );
}

/** Waits for the new key. Nothing changes until it is a free one, or "Swap keys" was picked. */
function Recorder({ action, shortcuts, mac, onPick, onSwap, onRemove, onCancel }: {
  action: Action;
  shortcuts: Shortcuts;
  mac: boolean;
  onPick: (combo: string) => void;
  onSwap: (other: ShortcutId) => void;
  onRemove: (() => void) | null;
  onCancel: () => void;
}) {
  const [wrong, setWrong] = useState<Extract<Check, { ok: false }> | null>(null);
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => field.current?.focus(), []);

  const latest = useRef({ onPick, onCancel, shortcuts, mac, id: action.id });
  useEffect(() => {
    latest.current = { onPick, onCancel, shortcuts, mac, id: action.id };
  });
  // Before every other handler: a key that is a shortcut now must not do its job here.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const now = latest.current;
      const bare = !e.ctrlKey && !e.metaKey && !e.altKey;
      const onButton = (e.target as HTMLElement | null)?.closest?.("button");
      if (bare && (e.key === "Tab" || (onButton && (e.key === "Enter" || e.key === " ")))) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select")) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") return now.onCancel();
      if (e.repeat) return;
      const combo = comboOf(e, now.mac);
      if (!combo) {
        const why = refusedKey(e);
        if (why) setWrong({ ok: false, why });
        return;
      }
      const check = checkKey(now.shortcuts, now.id, combo, now.mac);
      if (check.ok) now.onPick(combo);
      else setWrong(check);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-1.5">
      <span className="min-w-0 flex-1 basis-32 leading-6">{action.label}</span>
      <div
        ref={field}
        role="group"
        tabIndex={-1}
        aria-label={`New key for ${action.label}`}
        className="flex min-h-11 items-center rounded-control border-2 border-dashed px-3 text-sm leading-5 [border-color:var(--text-primary)] focus:outline-none"
      >
        {COPY.listening} <span className="ml-1 text-secondary">· Esc cancels</span>
      </div>
      <p role="alert" className={cn("basis-full text-sm leading-5", !wrong && "sr-only")}>
        {wrong?.why}
      </p>
      <div className="flex flex-wrap gap-2">
        {wrong?.clash ? (
          <Button size="sm" onClick={() => onSwap(wrong.clash as ShortcutId)} aria-label={`Swap keys with ${actionOf(wrong.clash).label}`}>
            Swap keys
          </Button>
        ) : null}
        {onRemove ? (
          <Button variant="secondary" size="sm" onClick={onRemove}>
            Remove key
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function SwitchRow({ id, title, description, checked, disabled, onChange }: { id: string; title: string; description: string; checked: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-border py-3.5 first:border-t-0 first:pt-0">
      <div>
        <p id={`${id}-t`} className="font-bold">
          {title}
        </p>
        <p className="text-sm leading-5 text-secondary">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} labelledBy={`${id}-t`} disabled={disabled} />
    </div>
  );
}
