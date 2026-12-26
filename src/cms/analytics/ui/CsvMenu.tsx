"use client";

import { useEffect, useId, useRef, useState } from "react";

type Cell = string | number | null;

/** ANL-01: quotes one CSV cell (RFC 4180) and blocks spreadsheet formulas. */
export function csvCell(v: Cell): string {
  if (v === null) return "";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v === "string") s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Rows to CSV; with `prev`, a prev_ column after each value column (not the first, the label column). */
export function toCsv(columns: string[], rows: Cell[][], prev?: Cell[][] | null, sep = ","): string {
  const head = prev ? [columns[0], ...columns.slice(1).flatMap((c) => [c, `prev_${c}`])] : columns;
  const body = rows.map((r, i) =>
    prev ? [r[0], ...r.slice(1).flatMap((c, j) => [c, prev[i]?.[j + 1] ?? null])] : r
  );
  const cell = sep === "," ? csvCell : (v: Cell) => (v === null ? "" : String(v).replace(/[\t\n\r]/g, " "));
  return [head, ...body].map((r) => r.map(cell).join(sep)).join("\n") + "\n";
}

/**
 * ANL-01: the per-card CSV menu: download (file named after the card and range), include the previous period
 * (prev_ columns), copy as a table for a sheet. Built from the numbers the card already shows: aggregates only.
 */
export default function CsvMenu({
  filename,
  columns,
  rows,
  prev,
}: {
  filename: string;
  columns: string[];
  rows: Cell[][];
  prev?: Cell[][] | null;
}) {
  const [open, setOpen] = useState(false);
  const [withPrev, setWithPrev] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const out = (e: globalThis.MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const usePrev = withPrev && prev ? prev : null;
  const download = () => {
    const blob = new Blob([toCsv(columns, rows, usePrev)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setOpen(false);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toCsv(columns, rows, usePrev, "\t"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button type="button" className="gaa-btn small" aria-haspopup="true" aria-expanded={open} aria-controls={menuId} onClick={() => setOpen((o) => !o)}>
        CSV
      </button>
      {open && (
        <div className="gaa-menu" id={menuId}>
          <button type="button" onClick={download}>
            Download CSV<small>{filename}</small>
          </button>
          {prev && (
            <label>
              <input type="checkbox" checked={withPrev} onChange={(e) => setWithPrev(e.target.checked)} />
              <span>
                Include previous period
                <br />
                <small>Adds a prev_ column per value</small>
              </span>
            </label>
          )}
          <button type="button" onClick={copy}>
            {copied ? "Copied" : "Copy as table"}
            <small>Paste into a sheet</small>
          </button>
          <span className="sr" aria-live="polite">
            {copied ? "Copied to the clipboard" : ""}
          </span>
        </div>
      )}
    </div>
  );
}
