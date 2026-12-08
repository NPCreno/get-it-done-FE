import { MK } from "../../mkClasses";
import { Icon } from "../../parts";
import { WINS_SAMPLE } from "./winsSample";

/** The hero's preview (`.prev` > `.pv`): real HTML text, one image to assistive tech (`role="img"`). */
export function TodaysWinsPreview() {
  const s = WINS_SAMPLE;
  return (
    <figure className="rounded-3xl bg-surface-sunken p-3 md:rounded-[40px] md:p-7">
      <div
        role="img"
        aria-label={s.label}
        className="grid gap-4 rounded-2xl border border-border bg-surface-raised p-[18px] md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-center md:gap-8 md:rounded-3xl md:p-[30px]"
      >
        <div className="flex flex-col gap-3 text-left">
          <p className="font-head text-[26px] font-normal leading-[28px]">
            {s.greeting.before}
            <em className={MK.em}>{s.greeting.em}</em>
            {s.greeting.after}
          </p>
          <p className={MK.bigN}>
            {s.done}
            <small className={MK.bigNSmall}>of {s.planned} done</small>
          </p>
          <div className="flex gap-[5px]" aria-hidden="true">
            {Array.from({ length: s.planned }, (_, i) => (
              <span key={i} className={`h-2.5 flex-1 rounded-full ${i < s.done ? "bg-accent-fill" : "bg-border"}`} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3 text-left">
          <div className={MK.sunbox}>
            <Icon name="award" />
            <span>
              <b className="font-extrabold">{s.streak.strong}</b>
              {s.streak.rest}
            </span>
          </div>
          <ul className="flex flex-wrap gap-2">
            {s.chips.map((chip) => (
              <li key={chip} className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full bg-surface px-3 text-[14px] font-semibold">
                <span className="grid h-4 w-4 flex-none place-items-center rounded-full bg-accent-fill text-on-accent">
                  <Icon name="check" className="h-2.5 w-2.5" style={{ strokeWidth: 4 }} />
                </span>
                {chip}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className={`${MK.note} pt-2.5 text-center`}>{s.caption}</figcaption>
    </figure>
  );
}
