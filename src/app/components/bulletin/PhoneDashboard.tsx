"use client";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { Layout, PhoneItem, Widget } from "@/app/contracts/bulletin";
import { completePhone, movePhone } from "@/lib/bulletin/layout";
import { DASH_CS } from "@/app/components/dashboard/dashClasses";
import { WIDGET_LABELS } from "./catalog";

const BTN =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface-raised px-3 text-sm font-semibold text-th-ink-hd disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

/** Phone height per widget type (the wide grid's height doesn't fit a phone column). */
const PHONE_MIN: Partial<Record<Widget["type"], string>> = {
  taskBoard: "min-h-[320px]",
  board: "min-h-[300px]",
  month: "min-h-[300px]",
  trend: "min-h-[200px]",
};

/**
 * FEAT-16 below 900 px: one column in the saved phone order; "half" widgets pair up. Arrange reorders,
 * resizes (full or half) and hides widgets. Free placement, backgrounds and stickers are for wider screens.
 */
export default function PhoneDashboard({
  layout,
  arranging,
  renderWidget,
  onChange,
  announce,
  nameOf,
}: {
  layout: Layout;
  arranging: boolean;
  renderWidget: (w: Widget) => ReactNode;
  onChange: (next: Layout) => void;
  announce: (m: string) => void;
  nameOf: (w: Widget) => string;
}) {
  const phone = completePhone(layout.wide, layout.phone);
  const byId = new Map(layout.wide.map((w) => [w.id, w]));
  const setPhone = (next: PhoneItem[]) => onChange({ ...layout, phone: next });

  if (arranging) {
    return (
      <ol className="flex flex-col gap-2">
        {phone.map((p, i) => {
          const w = byId.get(p.id);
          if (!w) return null;
          const name = nameOf(w);
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface-raised p-2">
              <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${p.hidden ? "text-th-ink-sub line-through" : "text-th-ink-hd"}`}>{name}</span>
              <button
                type="button"
                className={BTN}
                disabled={i === 0}
                aria-label={`Move ${name} up`}
                onClick={() => {
                  setPhone(movePhone(phone, p.id, -1));
                  announce(`${name} moved to position ${i}.`);
                }}
              >
                <ArrowUp aria-hidden="true" className="size-4" />
              </button>
              <button
                type="button"
                className={BTN}
                disabled={i === phone.length - 1}
                aria-label={`Move ${name} down`}
                onClick={() => {
                  setPhone(movePhone(phone, p.id, 1));
                  announce(`${name} moved to position ${i + 2}.`);
                }}
              >
                <ArrowDown aria-hidden="true" className="size-4" />
              </button>
              <label className="sr-only" htmlFor={`pa-size-${p.id}`}>
                {name} size
              </label>
              <select
                id={`pa-size-${p.id}`}
                value={p.size}
                onChange={(e) => setPhone(phone.map((x) => (x.id === p.id ? { ...x, size: e.target.value as PhoneItem["size"] } : x)))}
                className="min-h-11 rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface px-2 text-sm text-th-ink-hd"
              >
                <option value="full">Full</option>
                <option value="half">Half</option>
              </select>
              <label className="flex min-h-11 items-center gap-1.5 text-sm text-th-ink-hd">
                <input
                  type="checkbox"
                  className="size-5"
                  checked={p.hidden}
                  onChange={(e) => setPhone(phone.map((x) => (x.id === p.id ? { ...x, hidden: e.target.checked } : x)))}
                />
                Hide
              </label>
            </li>
          );
        })}
      </ol>
    );
  }

  const shown = phone.filter((p) => !p.hidden && byId.has(p.id));
  if (shown.length === 0) return <p className={DASH_CS}>Every widget is hidden on phones. Arrange to show some.</p>;
  return (
    <div className="grid grid-cols-2 gap-4">
      {shown.map((p) => {
        const w = byId.get(p.id) as Widget;
        return (
          <div key={p.id} className={`${p.size === "full" ? "col-span-2" : "col-span-1"} ${PHONE_MIN[w.type] ?? ""} flex [&>*]:w-full`}>
            {renderWidget(w)}
          </div>
        );
      })}
    </div>
  );
}

export const WIDGET_NAME = (w: Widget, projectName?: string) =>
  w.type === "board" && projectName ? `Board: ${projectName}` : WIDGET_LABELS[w.type].name;
