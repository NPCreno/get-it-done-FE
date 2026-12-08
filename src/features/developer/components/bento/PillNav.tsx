"use client";

import { useEffect, useState } from "react";
import { pickActive } from "../../spy";

export type PillNavItem = { id: string; label: string };

/**
 * HC-Spec §4: anchor links in a pill bar; scroll spy fills the pill of the section in view
 * (`aria-current="true"`). Sections are the elements with `data-spy` (both project tiles are "work").
 */
export function PillNav({ items, label }: { items: PillNavItem[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id);
  const ids = items.map((i) => i.id).join(" ");

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const known = new Set(ids.split(" "));
      const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-spy]"))
        .filter((el) => known.has(el.dataset.spy ?? ""))
        .map((el) => ({ spy: el.dataset.spy!, top: el.getBoundingClientRect().top }));
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const next = pickActive(sections, window.innerHeight * 0.35, atBottom);
      if (next) setActive(next);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ids]);

  return (
    <nav aria-label={label} className="b-pills b-wide-only">
      {items.map((item) => (
        <a key={item.id} href={`#${item.id}`} className="b-pill" aria-current={active === item.id ? "true" : undefined} onClick={() => setActive(item.id)}>
          {item.label}
        </a>
      ))}
    </nav>
  );
}
