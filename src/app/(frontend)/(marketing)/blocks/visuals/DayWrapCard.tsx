import { cn } from "@/lib/utils";
import { MK } from "../../mkClasses";

/** Board 21's featureSplit card: a sample "wrap" for one day. */
export const DAY_WRAP_SAMPLE = {
  date: "Wednesday 25 November",
  title: { before: "That's a ", em: "wrap", after: "." },
  done: 5,
  label: "of 6 done today",
  streak: "10 days in a row. Your longest streak yet.",
  left: "Left for later: 30-minute run",
  move: "Move to tomorrow",
} as const;

export function DayWrapCard() {
  const s = DAY_WRAP_SAMPLE;
  return (
    <div className={MK.card}>
      <p className={cn(MK.over, "text-secondary")}>{s.date}</p>
      <p className="font-head text-[40px] font-normal leading-[40px] tracking-[-.01em]">
        {s.title.before}
        <em className={MK.em}>{s.title.em}</em>
        {s.title.after}
      </p>
      <p className={cn(MK.bigN, "text-[56px] leading-none")}>
        {s.done}
        <small className={MK.bigNSmall}>{s.label}</small>
      </p>
      <div className={MK.sunbox}>{s.streak}</div>
      <div className="flex items-center justify-between gap-2.5 rounded-[14px] bg-surface px-3.5 py-3">
        <span className="text-[14px] text-secondary">{s.left}</span>
        {/* Not interactive: a picture of the button, as on the board. */}
        <span className={cn(MK.btn, "min-h-9 border-border-strong bg-surface-raised px-3 text-[13px] leading-none")}>{s.move}</span>
      </div>
    </div>
  );
}
