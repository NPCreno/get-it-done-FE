"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ANALYTICS_DAYS_MAX, ANALYTICS_PRESETS } from "@/app/contracts/analytics";
import { addDays, customOk, rangeLabel, shortDay, spanDays, viewHref, viewDays, type Section, type View } from "../view";

/**
 * ANL-01: the header controls (design A). Range is a radio group (7 d, 30 d, 90 d, Custom); compare is a checkbox.
 * Both live in the URL (?range=30d, ?from=&to=, compare=0 to turn it off) and apply to every card on every page.
 */
export default function Controls({ section, view, today, updated }: { section: Section; view: View; today: string; updated: string }) {
  const router = useRouter();
  const [custom, setCustom] = useState(false);
  const go = (next: Pick<View, "range" | "compare">) => router.push(viewHref(section, next));
  const days = viewDays(view);
  const preset = view.range.kind === "preset" ? view.range.days : null;

  return (
    <div className="gaa-controls">
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="sr">Range</legend>
        <div className="gaa-seg">
          {ANALYTICS_PRESETS.map((d) => (
            <label key={d}>
              <input type="radio" name="gaa-range" checked={preset === d} onChange={() => go({ range: { kind: "preset", days: d }, compare: view.compare })} />
              <span>{d} d</span>
            </label>
          ))}
          <label>
            <input type="radio" name="gaa-range" checked={view.range.kind === "custom" || custom} onChange={() => setCustom(true)} onClick={() => setCustom(true)} />
            <span>{view.range.kind === "custom" ? rangeLabel(view) : "Custom"}</span>
          </label>
        </div>
      </fieldset>
      <label className="gaa-check">
        <input type="checkbox" checked={view.compare} onChange={(e) => go({ range: view.range, compare: e.target.checked })} />
        Compare to previous {days} d
      </label>
      <span className="muted" style={{ fontSize: 12 }}>
        Updated {updated}
      </span>
      {custom && <CustomRange view={view} today={today} onClose={() => setCustom(false)} onApply={(from, to) => { setCustom(false); go({ range: { kind: "custom", from, to }, compare: view.compare }); }} onPreset={(d) => { setCustom(false); go({ range: { kind: "preset", days: d }, compare: view.compare }); }} />}
    </div>
  );
}

function monthBounds(today: string, back: 0 | 1): [string, string] {
  const [y, m] = today.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 10);
  const last = back === 0 ? today : new Date(Date.UTC(y, m - back, 0)).toISOString().slice(0, 10);
  return [first, last];
}

function CustomRange({
  view,
  today,
  onClose,
  onApply,
  onPreset,
}: {
  view: View;
  today: string;
  onClose: () => void;
  onApply: (from: string, to: string) => void;
  onPreset: (days: number) => void;
}) {
  const [from, setFrom] = useState(view.range.kind === "custom" ? view.range.from : addDays(today, 1 - viewDays(view)));
  const [to, setTo] = useState(view.range.kind === "custom" ? view.range.to : today);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  const ok = customOk(from, to, today);
  const len = ok ? spanDays(from, to) : 0;
  const thisMonth = monthBounds(today, 0);
  const lastMonth = monthBounds(today, 1);

  return (
    <div className="gaa-pop" role="dialog" aria-label="Custom range">
      <div className="presets">
        {ANALYTICS_PRESETS.map((d, i) => (
          <button key={d} ref={i === 0 ? first : undefined} type="button" className="gaa-btn small" onClick={() => onPreset(d)}>
            Last {d} days
          </button>
        ))}
        <button type="button" className="gaa-btn small" onClick={() => onApply(...thisMonth)}>
          This month
        </button>
        <button type="button" className="gaa-btn small" onClick={() => onApply(...lastMonth)}>
          Last month
        </button>
      </div>
      <div className="row">
        <label>
          From
          <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <p className="note" aria-live="polite">
        {ok
          ? `Compares with ${shortDay(addDays(from, -len))} – ${shortDay(addDays(from, -1))} (same length, just before). Max range ${ANALYTICS_DAYS_MAX} days. Times in UTC.`
          : `Pick a start on or before the end, not after today, at most ${ANALYTICS_DAYS_MAX} days. Times in UTC.`}
      </p>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="gaa-btn" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="gaa-btn primary" disabled={!ok} onClick={() => onApply(from, to)}>
          Apply
        </button>
      </div>
    </div>
  );
}

/** Below 768 px the sidebar becomes this select. */
export function SectionPicker({ section, options }: { section: Section; options: { value: Section; label: string; href: string }[] }) {
  const router = useRouter();
  return (
    <label className="gaa-picker">
      <span className="sr">Section</span>
      <select value={section} onChange={(e) => router.push(options.find((o) => o.value === e.target.value)?.href ?? "/admin/analytics")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Reloads the page's data (an error card's Retry, the stale banner's Refresh now). */
export function RefreshButton({ label = "Retry" }: { label?: string }) {
  const router = useRouter();
  return (
    <button type="button" className="gaa-btn small" onClick={() => router.refresh()}>
      {label}
    </button>
  );
}

/** Growth's Signups card: Day / Week toggle (a radio pair). */
export function DayWeek({ value, onChange }: { value: "day" | "week"; onChange: (v: "day" | "week") => void }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="sr">Group by</legend>
      <div className="gaa-seg">
        {(["day", "week"] as const).map((v) => (
          <label key={v}>
            <input type="radio" name="gaa-dayweek" checked={value === v} onChange={() => onChange(v)} />
            <span style={{ minHeight: 28 }}>{v === "day" ? "Day" : "Week"}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
