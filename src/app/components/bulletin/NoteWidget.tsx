"use client";
import { NOTE_MAX } from "@/app/contracts/bulletin";
import { DASH_CARD, DASH_CH, DASH_CS, DASH_SM } from "@/app/components/dashboard/dashClasses";

/** FEAT-16 Note widget. While the layout is edited it is a text box (saved with Done); otherwise plain text. */
export default function NoteWidget({
  id,
  text,
  editing,
  onChange,
}: {
  id: string;
  text: string;
  editing: boolean;
  onChange?: (text: string) => void;
}) {
  const headingId = `bw-note-${id}`;
  return (
    <section aria-labelledby={headingId} className={`${DASH_CARD} ${DASH_SM} h-full`}>
      <h2 id={headingId} className={DASH_CH}>
        Note
      </h2>
      {editing ? (
        <>
          <label htmlFor={`${headingId}-text`} className="sr-only">
            Note text
          </label>
          <textarea
            id={`${headingId}-text`}
            value={text}
            maxLength={NOTE_MAX}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder="Write a note to yourself"
            className="min-h-0 flex-1 resize-none rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface p-2 text-sm text-th-ink-hd"
          />
          <span className={`${DASH_CS} text-right`}>
            {text.length}/{NOTE_MAX}
          </span>
        </>
      ) : (
        <p className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap text-sm leading-5 text-th-ink-hd">
          {text.trim() ? text : <span className="text-th-ink-sub">Empty note. Edit layout to write one.</span>}
        </p>
      )}
    </section>
  );
}
