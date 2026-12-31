"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Check, Repeat } from "lucide-react";
import InputBox from "@/app/components/inputBox";
import { FIELD_LABEL } from "@/app/components/fields/fieldRules";
import { FieldHint, controlClasses } from "@/app/components/ui/field";
import { chooseRepeat, REPEAT_CHOICES, type RepeatContext, type RepeatDraft, type RepeatPlan } from "@/lib/repeatDraft";
import { longestMonth, MAX_COUNT, MAX_INTERVAL } from "@/lib/repeatRule";
import { DAY_NAMES, dueNote, MONTH_NAMES, NTH_NAMES, previewDates, repeatDayLabel, repeatSentence, shortMonthNote } from "@/lib/repeatText";
import { cn } from "@/lib/utils";

/** FEAT-25 (design A, "Presets + Custom"): how a task repeats, in New and Edit task. */

const FOCUS =
  "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const TEXT = "font-body text-base leading-6 text-primary";
/** Monday first. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const UNITS = ["day", "week", "month", "year"] as const;
const NTHS = [1, 2, 3, 4, -1];

export interface RepeatFieldProps {
  draft: RepeatDraft;
  onChange: (draft: RepeatDraft) => void;
  plan: RepeatPlan;
  /** The due day in the form, local `YYYY-MM-DD`. */
  due: string | null;
  today: string;
  /** Editing: the schedule as saved. */
  saved?: RepeatContext | null;
  /** Editing: saving would change the schedule. */
  changed?: boolean;
  /** Editing: the saved schedule is still on its way. */
  loading?: boolean;
  /** Goes up with every refused save, so the message is read out again. */
  attempt?: number;
}

export function RepeatField({ draft, onChange, plan, due, today, saved = null, changed = false, loading = false, attempt = 0 }: RepeatFieldProps) {
  const labelId = useId();
  const chips = useRef<(HTMLButtonElement | null)[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const day = due ?? plan.start;
  // Custom opens below the fold of the dialog: bring it up. Only when it was just picked, not when a task opens with it.
  const openedCustom = useRef(false);
  useEffect(() => {
    if (openedCustom.current && draft.choice === "custom") box.current?.scrollIntoView({ block: "start" });
    openedCustom.current = false;
  }, [draft.choice]);
  const pick = (i: number, focus = false) => {
    const at = (i + REPEAT_CHOICES.length) % REPEAT_CHOICES.length;
    openedCustom.current = REPEAT_CHOICES[at].value === "custom";
    onChange(chooseRepeat(draft, REPEAT_CHOICES[at].value, day));
    if (focus) chips.current[at]?.focus();
  };

  return (
    <div ref={box} className="flex flex-col gap-3 border-t border-border pt-[14px]" aria-busy={loading || undefined}>
      <div className="flex flex-col gap-1">
        <p id={labelId} className={FIELD_LABEL}>
          Repeat
        </p>
        <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-x-2">
          {REPEAT_CHOICES.map((c, i) => {
            const on = !loading && c.value === draft.choice;
            return (
              <button
                key={c.value}
                ref={(el) => {
                  chips.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on || (loading && i === 0) ? 0 : -1}
                disabled={loading}
                onClick={() => pick(i)}
                onKeyDown={(e) => {
                  const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: REPEAT_CHOICES.length - 1 }[e.key];
                  if (to === undefined) return;
                  e.preventDefault();
                  pick(to, true);
                }}
                // 40 px drawn in a 44 px target.
                className={cn("group cursor-pointer rounded-full py-0.5 disabled:cursor-default disabled:opacity-50", FOCUS)}
              >
                <span
                  className={cn(
                    "flex h-10 items-center gap-1.5 rounded-full border px-4 font-body text-sm leading-5 text-primary",
                    on
                      ? "border-transparent bg-accent-subtle font-bold shadow-[inset_0_0_0_2px_var(--text-primary)]"
                      : "border-border-strong bg-surface-raised group-enabled:group-hover:bg-surface-sunken"
                  )}
                >
                  {on ? <Check aria-hidden="true" strokeWidth={2.5} className="size-4 shrink-0" /> : null}
                  {c.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {!loading && draft.choice === "custom" ? <CustomRepeat draft={draft} onChange={onChange} plan={plan} attempt={attempt} /> : null}
      {loading ? null : (
        <Summary
          plan={plan}
          due={due}
          today={today}
          saved={saved}
          changed={changed}
          onChangeDay={
            draft.choice === "weekly" || draft.choice === "monthly" ? () => pick(REPEAT_CHOICES.length - 1, true) : undefined
          }
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- summary

function Summary({
  plan,
  due,
  today,
  saved,
  changed,
  onChangeDay,
}: Pick<RepeatFieldProps, "plan" | "due" | "today"> & { saved: RepeatContext | null; changed: boolean; onChangeDay?: () => void }) {
  const { rule, start, problem } = plan;
  const shown = rule && !problem ? rule : null;
  const dates = shown ? previewDates(shown, start, today, plan.used) : [];
  const notes = shown ? [dueNote(due === start ? due : null, plan.first, today), shortMonthNote(shown)].filter(Boolean) : [];
  return (
    <>
      {/* Always there, so a screen reader hears it change. */}
      <div aria-live="polite" className={shown ? undefined : "hidden"}>
        {shown ? (
          <div className="flex gap-3 rounded-[12px] bg-accent-subtle p-4 text-primary">
            <Repeat aria-hidden="true" strokeWidth={2} className="mt-0.5 size-5 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="flex flex-wrap items-baseline gap-x-3 font-body text-base font-bold leading-6">
                {repeatSentence(shown, today)}
                {onChangeDay ? (
                  <button
                    type="button"
                    onClick={onChangeDay}
                    className={cn("relative cursor-pointer text-sm font-bold leading-5 underline underline-offset-2 before:absolute before:-inset-x-1 before:-inset-y-3 before:content-['']", FOCUS)}
                  >
                    Change day
                  </button>
                ) : null}
              </p>
              {dates.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm leading-5">
                  <span>{dates.length === 1 ? "Next" : `Next ${dates.length}`}</span>
                  <ul className="contents">
                    {dates.map((d) => (
                      <li key={d.date} className="rounded-full border border-border bg-surface-raised px-2.5 py-0.5">
                        {d.label}
                        {d.tag ? <span className="font-bold"> · {d.tag}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {notes.map((n) => (
                <p key={n} className="text-sm leading-5">
                  {n}
                </p>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      <div role="status" className={saved?.rrule && changed && !problem ? undefined : "hidden"}>
        {saved?.rrule && changed && !problem ? <EditNote plan={plan} saved={saved} today={today} /> : null}
      </div>
    </>
  );
}

/** Editing: what saving the new schedule does. */
function EditNote({ plan, saved, today }: { plan: RepeatPlan; saved: RepeatContext; today: string }) {
  const kept = saved.done > 0 ? `the ${saved.done} you’ve done stay as they are.` : null;
  return (
    <p className="rounded-control border border-border-strong px-4 py-3 font-body text-sm leading-5 text-primary">
      {plan.finishes ? (
        <>You’ve already done {saved.counted}, so saving will finish this task.</>
      ) : plan.rule ? (
        <>
          <b>Only future days change.</b> {kept ? `Past days and ${kept}` : "Past days stay as they are."}
          {plan.first ? ` New schedule starts ${repeatDayLabel(plan.first, plan.first.slice(0, 4) > String(Number(today.slice(0, 4)) + 1))}.` : null}
        </>
      ) : (
        <>
          <b>It stops repeating.</b> This one stays as a normal task{kept ? `, and ${kept}` : "."}
        </>
      )}
    </p>
  );
}

// ----------------------------------------------------------------- custom

function CustomRepeat({
  draft: d,
  onChange,
  plan,
  attempt,
}: {
  draft: RepeatDraft;
  onChange: (draft: RepeatDraft) => void;
  plan: RepeatPlan;
  attempt: number;
}) {
  const id = useId();
  const set = (patch: Partial<RepeatDraft>) => onChange({ ...d, ...patch });
  const many = d.interval !== 1;
  const problem = plan.problem;
  return (
    <div role="group" aria-label="Custom repeat" className="flex flex-col gap-4 rounded-[12px] border border-border-strong p-4 max-[599px]:p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={TEXT}>Every</span>
        <Stepper label="How many" value={d.interval} min={1} max={MAX_INTERVAL} onChange={(interval) => set({ interval })} />
        <Pick
          label="Days, weeks, months or years"
          className="w-32"
          value={many ? `${d.unit}s` : d.unit}
          options={UNITS.map((u) => (many ? `${u}s` : u))}
          onPick={(i) => set({ unit: UNITS[i] })}
        />
      </div>

      {d.unit === "week" ? (
        <div className="flex flex-col gap-1.5" data-field="repeat_days">
          <span id={`${id}-on`} className={FIELD_LABEL}>
            On
          </span>
          <div role="group" aria-labelledby={`${id}-on`} aria-describedby={problem?.field === "repeat_days" ? `${id}-days` : undefined} className="flex flex-wrap gap-1.5">
            {WEEK.map((w) => {
              const on = d.weekdays.includes(w);
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={on}
                  aria-label={DAY_NAMES[w]}
                  onClick={() => set({ weekdays: on ? d.weekdays.filter((x) => x !== w) : [...d.weekdays, w] })}
                  className={cn(
                    "grid size-11 cursor-pointer place-items-center rounded-full border font-body text-sm leading-none max-[359px]:size-10",
                    FOCUS,
                    on
                      ? "border-accent-fill bg-accent-fill font-bold text-on-accent underline underline-offset-2"
                      : "border-border-strong bg-surface-raised text-primary"
                  )}
                >
                  {DAY_NAMES[w].slice(0, 2)}
                </button>
              );
            })}
          </div>
          {problem?.field === "repeat_days" ? <Problem key={attempt} id={`${id}-days`} text={problem.message} /> : null}
        </div>
      ) : null}

      {d.unit === "month" ? (
        <fieldset className="flex flex-col gap-1">
          <legend className={cn(FIELD_LABEL, "mb-1")}>On</legend>
          <Choice name={`${id}-m`} checked={d.monthOn === "day"} onPick={() => set({ monthOn: "day" })} label="Day">
            <Stepper label="Day of the month" value={d.monthDay} min={1} max={31} onChange={(monthDay) => set({ monthDay, monthOn: "day" })} />
            <span className={TEXT}>of the month</span>
          </Choice>
          <Choice name={`${id}-m`} checked={d.monthOn === "nth"} onPick={() => set({ monthOn: "nth" })} label="The">
            <Pick
              label="Which one"
              className="w-28"
              value={NTH_NAMES[d.nth]}
              options={NTHS.map((n) => NTH_NAMES[n])}
              onPick={(i) => set({ nth: NTHS[i], monthOn: "nth" })}
            />
            <Pick
              label="Weekday"
              className="w-36"
              value={DAY_NAMES[d.nthWeekday]}
              options={WEEK.map((w) => DAY_NAMES[w])}
              onPick={(i) => set({ nthWeekday: WEEK[i], monthOn: "nth" })}
            />
          </Choice>
          <Choice name={`${id}-m`} checked={d.monthOn === "last"} onPick={() => set({ monthOn: "last" })} label="The last day of the month" />
        </fieldset>
      ) : null}

      {d.unit === "year" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className={TEXT}>On</span>
          <Pick
            label="Month"
            className="w-36"
            value={MONTH_NAMES[d.month - 1]}
            options={MONTH_NAMES}
            onPick={(i) => set({ month: i + 1, yearDay: Math.min(d.yearDay, longestMonth(i + 1)) })}
          />
          <Stepper label="Day" value={d.yearDay} min={1} max={longestMonth(d.month)} onChange={(yearDay) => set({ yearDay })} />
        </div>
      ) : null}

      <fieldset className="flex flex-col gap-1 border-t border-border pt-3" data-field="repeat_end">
        <legend className={cn(FIELD_LABEL, "float-left mb-1 w-full")}>Ends</legend>
        <Choice name={`${id}-e`} checked={d.ends === "never"} onPick={() => set({ ends: "never" })} label="Never" />
        <Choice name={`${id}-e`} checked={d.ends === "until"} onPick={() => set({ ends: "until" })} label="On a date">
          {d.ends === "until" ? (
            <div className="w-52">
              <InputBox
                type="date"
                label="End date"
                isLabelVisible={false}
                placeholder="Select end date"
                value={{ name: d.until ? `${d.until}T00:00:00` : "" }}
                onChange={(e) => set({ until: localDay(e.target.value) })}
              />
            </div>
          ) : null}
        </Choice>
        <Choice name={`${id}-e`} checked={d.ends === "count"} onPick={() => set({ ends: "count" })} label="After">
          <Stepper label="How many times" value={d.count} min={1} max={MAX_COUNT} onChange={(count) => set({ count, ends: "count" })} />
          <span className={TEXT}>{d.count === 1 ? "time" : "times"}</span>
        </Choice>
        {problem?.field === "repeat_end" ? <Problem key={attempt} text={problem.message} /> : null}
      </fieldset>
    </div>
  );
}

/** The picker hands back local midnight as an ISO instant. */
function localDay(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const Problem = ({ id, text }: { id?: string; text: string }) => (
  <div role="alert" id={id}>
    <FieldHint tone="error">{text}</FieldHint>
  </div>
);

/** One radio row; the fields in it pick the row too. */
function Choice({ name, checked, onPick, label, children }: { name: string; checked: boolean; onPick: () => void; label: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-2">
      <label className={cn("flex min-h-11 cursor-pointer items-center gap-2.5", TEXT)}>
        <input
          type="radio"
          name={name}
          checked={checked}
          onChange={onPick}
          className={cn("size-5 shrink-0 cursor-pointer accent-[var(--accent-fill)]", FOCUS)}
        />
        {label}
      </label>
      {children}
    </div>
  );
}

/** A dropdown whose label is only read out. */
function Pick({ label, value, options, onPick, className }: { label: string; value: string; options: readonly string[]; onPick: (index: number) => void; className?: string }) {
  return (
    <div className={className}>
      <InputBox
        type="dropdown"
        label={label}
        isLabelVisible={false}
        placeholder={label}
        value={{ name: value }}
        dropdownptions={options.map((name) => ({ name }))}
        onSelect={(o) => onPick(options.indexOf(o.name))}
      />
    </div>
  );
}

/** "− 2 +": typing works too; a number outside the range goes to its nearest end on leaving the field. */
function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const button = cn(
    "grid size-11 shrink-0 cursor-pointer place-items-center font-body text-xl leading-none text-primary disabled:cursor-not-allowed disabled:opacity-45",
    FOCUS
  );
  const step = (by: number) => {
    setTyped(null);
    onChange(Math.min(max, Math.max(min, value + by)));
  };
  return (
    <div role="group" aria-label={label} className={cn(controlClasses(), "flex w-auto items-center overflow-hidden !px-0")}>
      <button type="button" aria-label="Less" disabled={value <= min} onClick={() => step(-1)} className={button}>
        −
      </button>
      <input
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        value={typed ?? String(value)}
        onChange={(e) => {
          const text = e.target.value.replace(/\D/g, "").slice(0, 2);
          setTyped(text);
          const n = Number(text);
          if (text && n >= min && n <= max) onChange(n);
        }}
        onBlur={() => {
          if (typed) onChange(Math.min(max, Math.max(min, Number(typed))));
          setTyped(null);
        }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          step(e.key === "ArrowUp" ? 1 : -1);
        }}
        className="w-9 min-w-0 self-stretch bg-transparent text-center font-body text-base leading-6 text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
      />
      <button type="button" aria-label="More" disabled={value >= max} onClick={() => step(1)} className={button}>
        +
      </button>
    </div>
  );
}
