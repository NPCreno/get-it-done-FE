"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { MonthGrid } from "@/app/components/fields/MonthGrid";
import { dayKey } from "@/app/components/fields/calendar";
import { Button } from "@/app/components/ui/button";
import { dateOf, dayLabel, dayOf, daysText, type Day, type Span } from "@/lib/timeline";
import { cn } from "@/lib/utils";

type Target = "start" | "due";

/** FEAT-33 "Dates": a first day and a due day on one calendar. Saved only with Save. */
export function DatesPanel({ value, now, oneDay, phone, onSave, onCancel }: {
  value: Span | null;
  now: Date;
  /** A repeating task takes one day: it has no start. */
  oneDay: boolean;
  phone: boolean;
  onSave: (next: Span | null) => void;
  onCancel: () => void;
}) {
  const [from, setFrom] = useState<Day | null>(value && value.from < value.to ? value.from : null);
  const [to, setTo] = useState<Day | null>(value?.to ?? null);
  const [target, setTarget] = useState<Target>("due");
  const at = value ? dateOf(value.to) : now;
  const [view, setView] = useState({ year: at.getFullYear(), month: at.getMonth() });
  const [focusKey, setFocusKey] = useState(dayKey(at));
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setTimeout(() => grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(), 0);
    return () => clearTimeout(t);
  }, []);

  const pick = (day: Date, shift: boolean) => {
    const d = dayOf(day);
    setFocusKey(dayKey(day));
    if (!oneDay && to !== null && (target === "start" || shift)) {
      setFrom(d === to ? null : Math.min(d, to));
      setTo(Math.max(d, to));
      setTarget("due");
      return;
    }
    setTo(d);
    if (from !== null && from >= d) setFrom(null);
  };
  const next: Span | null = to === null ? null : { from: from ?? to, to };
  const field = (t: Target, day: Day | null, none: string) => (
    <Button
      variant="secondary"
      size="sm"
      aria-pressed={target === t}
      disabled={t === "start" && to === null}
      className={cn("min-w-0 flex-1 justify-between", target === t && "bg-accent-subtle [border-color:var(--text-primary)] enabled:hover:bg-accent-subtle")}
      onClick={() => setTarget(t)}
    >
      <span className="truncate">{day === null ? none : `${t === "start" ? "Start" : "Due"}: ${dayLabel(day)}`}</span>
      <ChevronDown aria-hidden="true" strokeWidth={2} className="!size-4" />
    </Button>
  );
  const clear = (label: string, onClick: () => void) => (
    <Button variant="ghost" size="icon" className="size-9 shrink-0 max-md:size-11" aria-label={label} onClick={onClick}>
      <X aria-hidden="true" strokeWidth={2} className="!size-4" />
    </Button>
  );
  return (
    <div className="flex flex-col gap-2.5 font-body">
      <p className="text-sm font-bold leading-5">{next && next.from < next.to ? `Dates · ${daysText(next.to - next.from + 1)}` : "Dates"}</p>
      <div className="flex flex-col gap-1.5">
        {oneDay ? null : (
          <div className="flex items-center gap-1">
            {field("start", from, "No start")}
            {from !== null ? clear("Remove the start day", () => setFrom(null)) : null}
          </div>
        )}
        <div className="flex items-center gap-1">
          {field("due", to, "No due date")}
          {to !== null && !oneDay
            ? clear("Remove the due date", () => {
                setTo(null);
                setFrom(null);
                setTarget("due");
              })
            : null}
        </div>
      </div>
      <MonthGrid
        gridRef={grid}
        now={now}
        selected={to === null ? null : dateOf(to)}
        from={from === null ? null : dateOf(from)}
        min={null}
        view={view}
        onView={setView}
        focusKey={focusKey}
        onFocusKey={setFocusKey}
        onPick={pick}
      />
      <p role="status" className="text-[13px] leading-[18px] text-secondary">
        {oneDay
          ? "A repeating task takes one day."
          : target === "start"
            ? "Pick the first day."
            : phone
              ? "Tap Start, then a day. Without a start it takes one day."
              : "Pick a day for Due. Shift+click, or Start, to pick a first day."}
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size={phone ? undefined : "sm"} onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" size={phone ? undefined : "sm"} onClick={() => onSave(next)}>
          Save
        </Button>
      </div>
    </div>
  );
}
