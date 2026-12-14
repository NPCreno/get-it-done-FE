import Image from "next/image";
import { formatReleaseDate, releaseId } from "@/features/updates/select";
import type { Release } from "@/features/updates/types";
import { ChangeGroups } from "./ChangeRow";
import { CopyLinkButton } from "./CopyLinkButton";
import { FOCUS, ReleaseTypeBadge } from "./parts";

/**
 * UPD-01 (handover §6–§7, §9): one release. `<article aria-labelledby>` with the headline as its h2; the version is
 * plain text and the date a `<time>`. From 1100 px a `168px 1fr` grid; below, the header sits above the body.
 * An empty optional field renders nothing and takes no gap. Rendered on the server for the first releases and on
 * the client for "Show older", so it uses nothing server-only.
 */
export function ReleaseEntry({ release, flash }: { release: Release; flash?: boolean }) {
  const id = releaseId(release.version);
  const titleId = `${id}-title`;
  return (
    <article
      id={id}
      aria-labelledby={titleId}
      data-release={release.version}
      data-flash={flash ? "on" : undefined}
      className="upd-release grid scroll-mt-24 gap-4 border-t border-border pt-8 first:border-t-0 first:pt-0 md:scroll-mt-6 md:pt-12 min-[1100px]:grid-cols-[168px_minmax(0,1fr)] min-[1100px]:gap-8"
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-[1100px]:flex-col min-[1100px]:items-start min-[1100px]:gap-2">
        <span className="flex items-center gap-1">
          <span className="font-head text-[34px] leading-none md:text-[44px]">{release.version}</span>
          <CopyLinkButton version={release.version} />
        </span>
        <time dateTime={release.releaseDate} className="text-[14px] leading-5 text-secondary">
          {formatReleaseDate(release.releaseDate)}
        </time>
        <ReleaseTypeBadge type={release.releaseType} />
      </header>
      <div className="flex min-w-0 flex-col gap-[18px]">
        <h2 id={titleId} tabIndex={-1} className={`rounded-[4px] font-body text-[21px] font-semibold leading-[1.25] md:text-[24px] ${FOCUS}`}>
          {release.headline}
        </h2>
        {release.summary ? <p className="max-w-[680px] text-[16px] leading-[26px] text-secondary">{release.summary}</p> : null}
        {release.cover ? (
          <Image
            src={release.cover.src}
            alt={release.cover.alt}
            width={release.cover.width}
            height={release.cover.height}
            sizes="(min-width: 1100px) 720px, 100vw"
            className="aspect-[16/7] w-full max-w-[720px] rounded-xl border border-border object-cover"
          />
        ) : null}
        {release.highlights?.length ? (
          <ul aria-label="Highlights" className="grid max-w-[900px] gap-4 md:grid-cols-3">
            {release.highlights.map((h) => (
              <li key={h.title} className="flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-surface-raised">
                {h.image ? (
                  <Image src={h.image.src} alt={h.image.alt} width={h.image.width} height={h.image.height} sizes="(min-width: 768px) 300px, 100vw" className="aspect-video w-full object-cover" />
                ) : null}
                <div className="flex flex-col gap-1 p-4 pt-3">
                  <h3 className="font-body text-[16px] font-semibold leading-6">{h.title}</h3>
                  <p className="text-[14px] leading-[21px] text-secondary">{h.text}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <ChangeGroups changes={release.changes} />
        {release.knownIssues?.length ? (
          <section aria-labelledby={`${id}-known`} className="flex flex-col gap-2 rounded-xl bg-[color:var(--upd-known-bg)] p-4">
            <h3 id={`${id}-known`} className="font-body text-[13px] font-semibold uppercase leading-5 tracking-[.04em] text-[color:var(--upd-known)]">
              Known issues
            </h3>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px] leading-6">
              {release.knownIssues.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </article>
  );
}
