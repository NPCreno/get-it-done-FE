import Link from "next/link";
import type { ReactNode } from "react";
import type { Delta } from "../format";
import { RefreshButton } from "./Controls";

/** ANL-01: the building blocks of design A (server components). */
export function Card({ title, links, tools, children, id }: { title: string; links?: { href: string; label: string }[]; tools?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="gaa-card" aria-labelledby={id}>
      <div className="top">
        <h2 id={id}>{title}</h2>
        <div className="tools">
          {links?.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label} <span aria-hidden="true">→</span>
            </Link>
          ))}
          {tools}
        </div>
      </div>
      {children}
    </section>
  );
}

export function DeltaChip({ delta }: { delta: Delta | null }) {
  if (!delta) return null;
  return (
    <span className={`gaa-delta${delta.good ? " good" : ""}`}>
      <span aria-hidden="true">{delta.text}</span>
      <span className="sr">{delta.label}</span>
    </span>
  );
}

export function Kpi({ label, value, delta, sub, spark }: { label: string; value: string; delta?: Delta | null; sub?: string; spark?: ReactNode }) {
  return (
    <div className="gaa-kpi">
      <div className="k">{label}</div>
      <div className="v">
        <b>{value}</b>
        <DeltaChip delta={delta ?? null} />
      </div>
      {sub && <div className="sub">{sub}</div>}
      {spark}
    </div>
  );
}

export function KpiSkeleton({ label }: { label: string }) {
  return (
    <div className="gaa-kpi" aria-busy="true">
      <div className="k">{label}</div>
      <div className="gaa-skel" style={{ height: 32, width: "60%" }} />
      <div className="gaa-skel" style={{ height: 20 }} />
    </div>
  );
}

export function KpiError({ label, refCode }: { label: string; refCode: string }) {
  return (
    <div className="gaa-kpi">
      <div className="k">{label}</div>
      <div className="v">
        <b>–</b>
      </div>
      <div className="sub">Couldn&apos;t load · {refCode}</div>
    </div>
  );
}

export function CardSkeleton({ title, height = 200 }: { title: string; height?: number }) {
  return (
    <section className="gaa-card" aria-busy="true">
      <div className="top">
        <h2>{title}</h2>
      </div>
      <div className="gaa-skel" style={{ height }} />
      <span className="sr">Loading {title}</span>
    </section>
  );
}

export function CardError({ title, refCode }: { title: string; refCode: string }) {
  return (
    <section className="gaa-card" role="alert">
      <div className="top">
        <h2>{title}</h2>
      </div>
      <div className="gaa-state">
        <b>Couldn&apos;t load this card</b>
        <span className="muted">The rest of the page is fine. Error ref {refCode}.</span>
        <RefreshButton />
      </div>
    </section>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: { href: string; label: string } }) {
  return (
    <div className="gaa-state">
      <b>{title}</b>
      <span className="muted">{text}</span>
      {action && (
        <Link className="gaa-btn small" href={action.href}>
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; tone: "acc" | "txt2" | "chart" | "prev" | "txt" | "faint"; box?: boolean }[] }) {
  const color = { acc: "var(--acc)", txt2: "var(--txt2)", chart: "var(--chart)", prev: "var(--chart)", txt: "var(--txt)", faint: "var(--faint)" };
  return (
    <div className="gaa-legend">
      {items.map((i) => (
        <span key={i.label}>
          <i
            className={i.box ? "box" : i.tone === "prev" ? "dash" : undefined}
            style={i.box ? { background: color[i.tone] } : { borderTopColor: color[i.tone] }}
            aria-hidden="true"
          />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** A share bar (feature use). Amber only for Bulletin, as the design says. */
export function ShareBar({ label, share, text, accent }: { label: string; share: number | null; text: string; accent?: boolean }) {
  return (
    <div className="gaa-feat">
      <span>{label}</span>
      <div className="gaa-bar" aria-hidden="true">
        {share !== null && <div className={accent ? "acc" : undefined} style={{ width: `${Math.round(share * 100)}%` }} />}
      </div>
      <span className="num" style={{ textAlign: "right" }}>
        {text}
      </span>
    </div>
  );
}
