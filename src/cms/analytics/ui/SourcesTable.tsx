"use client";

import { useState } from "react";
import { pct, SMALL } from "../format";
import CsvMenu from "./CsvMenu";

type Row = { ref: string; count: number | null; rate: number | null; groups: number | null };

/** ANL-01: signup sources, by referrer/ref tag or by UTM campaign. Groups of 1–4 are folded into one row. */
export default function SourcesTable({ sources, campaigns, range }: { sources: Row[]; campaigns: Row[]; range: { from: string; to: string } }) {
  const [by, setBy] = useState<"ref" | "campaign">("ref");
  const rows = by === "ref" ? sources : campaigns;
  const name = (r: Row) => (r.ref === "other" && r.groups !== null ? `Other (${r.groups} source${r.groups === 1 ? "" : "s"}${r.count === null ? " under 5" : ""})` : r.ref === "direct" ? "Direct (no tag or referrer)" : r.ref);
  return (
    <section className="gaa-card" aria-labelledby="gaa-sources">
      <div className="top">
        <h2 id="gaa-sources">Signup source · referrer / UTM</h2>
        <div className="tools">
          <CsvMenu
            filename={`signup_${by === "ref" ? "source" : "campaign"}_${range.from}_${range.to}.csv`}
            columns={[by === "ref" ? "source" : "campaign", "signups", "share"]}
            rows={rows.map((r) => [name(r), r.count === null ? SMALL : r.count, r.count === null ? SMALL : pct(r.rate)])}
          />
        </div>
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="sr">Group sources by</legend>
        <div className="gaa-seg">
          <label>
            <input type="radio" name="gaa-src" checked={by === "ref"} onChange={() => setBy("ref")} />
            <span style={{ minHeight: 28 }}>Referrer</span>
          </label>
          <label>
            <input type="radio" name="gaa-src" checked={by === "campaign"} onChange={() => setBy("campaign")} />
            <span style={{ minHeight: 28 }}>UTM campaign</span>
          </label>
        </div>
      </fieldset>
      {rows.length === 0 ? (
        <p className="muted">{by === "ref" ? "No signups in this range." : "No signups came with a utm_campaign in this range."}</p>
      ) : (
        <div className="gaa-scroll">
          <table className="t">
            <thead>
              <tr>
                <th scope="col" style={{ width: "60%" }}>{by === "ref" ? "Source" : "Campaign"}</th>
                <th scope="col" className="r">Signups</th>
                <th scope="col" className="r">Share</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.ref}>
                  <th scope="row">{name(r)}</th>
                  <td className="r">{r.count === null ? `${SMALL} each` : r.count.toLocaleString("en-US")}</td>
                  <td className="r muted">{r.count === null ? "—" : pct(r.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="note">Groups of 1–4 people are hidden so nobody can be singled out. Totals still include them.</p>
    </section>
  );
}
