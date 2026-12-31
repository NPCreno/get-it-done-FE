import { LAYER } from "@/app/components/ui/layers";
import { BULK_COPY, doneText } from "@/lib/bulk";

export const FOLD_MS = 220;
const CARD_MS = 1_500;
const PIECES = 26;
const COLORS = ["--accent", "--done-fill", "--secondary-teal", "--accent-text"];

export const calmMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * FEAT-28 "12 done. Nice clear-out.", with one burst of confetti. Drawn outside React: the list and its bar may be gone
 * by the time it plays. The toast says the same to a screen reader.
 */
export function playDoneBurst(n: number): void {
  const still = calmMotion();
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  root.className = `pointer-events-none fixed inset-0 grid place-items-center ${LAYER.toast}`;
  const card = document.createElement("div");
  card.className = "relative rounded-card border border-border bg-surface-raised px-8 py-5 text-center font-body text-primary shadow-overlay";
  const title = document.createElement("p");
  title.className = "font-heading text-2xl leading-8 [font-weight:var(--w-heading)]";
  title.textContent = doneText(n).replace(/ tasks?/, "");
  const line = document.createElement("p");
  line.className = "text-sm leading-5 text-secondary";
  line.textContent = BULK_COPY.doneCard;
  card.append(title, line);
  root.append(card);
  document.body.append(root);
  card.animate(
    still
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }]
      : [
          { opacity: 0, transform: "scale(.9)" },
          { opacity: 1, transform: "scale(1)", offset: 0.12 },
          { opacity: 1, transform: "scale(1)", offset: 0.86 },
          { opacity: 0, transform: "scale(.98)" },
        ],
    { duration: CARD_MS, easing: "ease-out", fill: "both" }
  );
  if (!still)
    for (let i = 0; i < PIECES; i++) {
      const bit = document.createElement("span");
      bit.className = "absolute left-1/2 top-1/2 h-2.5 w-1.5 rounded-[2px]";
      bit.style.backgroundColor = `var(${COLORS[i % COLORS.length]})`;
      card.append(bit);
      const angle = (i / PIECES) * Math.PI * 2;
      const far = 90 + Math.random() * 90;
      const [x, y] = [Math.cos(angle) * far * 1.3, Math.sin(angle) * far];
      bit.animate(
        [
          { transform: "translate(-50%, -50%)", opacity: 1 },
          { transform: `translate(${x}px, ${y}px) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${x * 1.1}px, ${y + 80}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
        ],
        { duration: 1_000, easing: "cubic-bezier(.2,.8,.3,1)", fill: "both" }
      );
    }
  setTimeout(() => root.remove(), CARD_MS);
}
