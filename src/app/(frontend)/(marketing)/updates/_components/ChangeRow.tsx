import Image from "next/image";
import Link from "next/link";
import { CHANGE_AREA_LABELS, CHANGE_SIDE_LABELS } from "@/features/updates/labels";
import { groupChanges, isExpandable } from "@/features/updates/select";
import type { ReleaseChange } from "@/features/updates/types";
import { ChevronIcon, FOCUS, TypeTag } from "./parts";

/**
 * UPD-01 (handover §7–§8): one change line. A row with details, an image or a link is a `<details>` whose whole row
 * is the `<summary>`; every other row is plain. All rows start closed, deep links included.
 */
function RowLine({ change, expandable }: { change: ReleaseChange; expandable: boolean }) {
  return (
    <div className="flex min-h-11 items-start gap-3 py-2.5">
      <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 flex-none rounded-full bg-[color:var(--text-secondary)]" />
      <div className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-baseline md:gap-3">
        <span className="min-w-0 flex-1 text-[15px] leading-6">{change.text}</span>
        <span className="flex flex-none items-center gap-2 text-[13px] leading-5 text-secondary">
          <span>{CHANGE_AREA_LABELS[change.area]}</span>
          {change.side ? (
            <span className="rounded-full border border-border px-1.5 text-[12px] leading-[18px]">{CHANGE_SIDE_LABELS[change.side]}</span>
          ) : null}
        </span>
      </div>
      <span aria-hidden="true" className="grid h-8 w-8 flex-none place-items-center text-secondary">
        {expandable ? <ChevronIcon className="transition-transform duration-fast group-open:rotate-180 motion-reduce:transition-none" /> : null}
      </span>
    </div>
  );
}

export function ChangeRow({ change }: { change: ReleaseChange }) {
  const expandable = isExpandable(change);
  if (!expandable) {
    return (
      <li className="border-b border-border">
        <RowLine change={change} expandable={false} />
      </li>
    );
  }
  return (
    <li className="border-b border-border">
      <details className="group">
        <summary className={`block cursor-pointer list-none rounded-[4px] [&::-webkit-details-marker]:hidden ${FOCUS}`}>
          <RowLine change={change} expandable />
          <span className="sr-only"> (more)</span>
        </summary>
        <div className="flex flex-col gap-3 pb-4 pl-[22px] pr-0 md:pr-[44px]">
          {change.details ? <p className="whitespace-pre-line text-[15px] leading-6 text-secondary">{change.details}</p> : null}
          {change.image ? (
            <Image
              src={change.image.src}
              alt={change.image.alt}
              width={change.image.width}
              height={change.image.height}
              sizes="320px"
              className="aspect-video w-[320px] max-w-full rounded-lg border border-border object-cover"
            />
          ) : null}
          {change.link ? (
            <Link href={change.link.url} className={`w-fit text-[15px] font-semibold text-accent-text underline underline-offset-2 ${FOCUS}`}>
              {change.link.label}
            </Link>
          ) : null}
        </div>
      </details>
    </li>
  );
}

/** The type groups of one release, in the fixed order: a TypeTag, then its rows. */
export function ChangeGroups({ changes }: { changes: ReleaseChange[] }) {
  return (
    <div className="flex flex-col gap-2">
      {groupChanges(changes).map((group) => (
        <div key={group.type}>
          <div className="py-2">
            <TypeTag type={group.type} />
          </div>
          <ul className="border-t border-border">
            {group.changes.map((change, i) => (
              <ChangeRow key={`${change.type}-${i}`} change={change} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
