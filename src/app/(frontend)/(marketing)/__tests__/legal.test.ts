import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LegalView } from "../_legal/LegalView";
import { dataDeletion, LEGAL_COLUMN, LEGAL_CONTACT, LEGAL_DRAFT, LEGAL_DRAFT_NOTE, privacy, terms } from "../_legal/legal.content";
import { legalMetadata } from "../_legal/metadata";
import { withLegalColumn } from "../globals/MarketingFooter";
import { isOpenRoute } from "@/lib/openRoutes";

describe("LEGAL-01: /privacy and /terms", () => {
  it("both pages are open to everyone", () => {
    expect(isOpenRoute("/privacy")).toBe(true);
    expect(isOpenRoute("/terms")).toBe(true);
    expect(isOpenRoute("/data-deletion")).toBe(true);
  });

  it("each page renders its title, every section heading and a mailto contact link", () => {
    for (const doc of [privacy, terms, dataDeletion]) {
      const s = renderToStaticMarkup(createElement(LegalView, { doc }));
      expect(s).toContain(`<h1`);
      expect(s).toContain(doc.title);
      for (const sec of doc.sections) expect(s).toContain(sec.heading.replace(/'/g, "&#x27;"));
      expect(s).toContain(`href="mailto:${LEGAL_CONTACT}"`);
    }
  });

  it("the wording is approved, so no draft note by default; the note still shows with draft on", () => {
    expect(LEGAL_DRAFT).toBe(false);
    expect(renderToStaticMarkup(createElement(LegalView, { doc: privacy }))).not.toContain(LEGAL_DRAFT_NOTE);
    expect(renderToStaticMarkup(createElement(LegalView, { doc: privacy, draft: true }))).toContain(LEGAL_DRAFT_NOTE);
  });

  it("the privacy policy names every service that handles user data", () => {
    const text = JSON.stringify(privacy);
    for (const vendor of ["Vercel", "Render", "Neon", "Brevo"]) expect(text).toContain(vendor);
    expect(text).toContain("30 days");
    // PERF-03: the Web Vitals beacon is disclosed.
    expect(text).toContain("how quickly the page loaded");
  });

  it("metadata has the page's own canonical URL", () => {
    expect(legalMetadata(privacy).alternates?.canonical).toBe("/privacy");
    expect(legalMetadata(terms).title).toBe("Terms of use: Get It Done");
    expect(legalMetadata(dataDeletion).alternates?.canonical).toBe("/data-deletion");
  });

  it("FEAT-04c: data deletion explains Settings deletion, disconnecting Facebook and the email route; privacy links it", () => {
    const text = JSON.stringify(dataDeletion);
    for (const words of ["Delete account", "Connected accounts", "Disconnect", "30 days", "Facebook"]) expect(text).toContain(words);
    expect(text).toContain(LEGAL_CONTACT);
    expect(JSON.stringify(privacy)).toContain("/data-deletion");
    expect(LEGAL_COLUMN.links.map((l) => l.url)).toContain("/data-deletion");
  });

  it("the footer adds the Legal column once, and keeps a CMS footer's own Legal column", () => {
    const product = { heading: "Product", links: [{ label: "Pricing", url: "/pricing" }] };
    expect(withLegalColumn([product])).toEqual([product, LEGAL_COLUMN]);
    const own = { heading: "Legal", links: [{ label: "Privacy", url: "/privacy" }] };
    expect(withLegalColumn([product, own])).toEqual([product, own]);
  });
});
