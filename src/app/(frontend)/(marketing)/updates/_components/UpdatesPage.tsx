import { filterReleases, initialView, presentTypes, stubsOf } from "@/features/updates/select";
import type { ChangeType, UpdatesContent } from "@/features/updates/types";
import { MarketingHeader } from "../../globals/MarketingHeader";
import type { HeaderContent } from "../../home.content";
import { UpdatesBody } from "./UpdatesBody";

type Props = {
  content: UpdatesContent;
  header?: HeaderContent;
  type?: ChangeType;
  focusVersion?: string;
  /** Live preview (draft mode): render every release, so an editor's saved draft shows wherever it sits. */
  showAll?: boolean;
};

/**
 * UPD-01 (handover §4–§6): `/updates` and `/updates/[version]`, direction A "Ledger". The server picks the first
 * releases (newest `initialCount`, or down to the focused version, or all of them in live preview); the client body
 * handles the rest. The body is not keyed: it stays mounted across filter changes and resets from each new snapshot.
 */
export function UpdatesPage({ content, header, type, focusVersion, showAll = false }: Props) {
  const { settings, releases } = content;
  const filtered = filterReleases(releases, type);
  const all = stubsOf(releases);
  const view = initialView(filtered, all, { initialCount: showAll ? Math.max(1, filtered.length) : settings.initialCount, focusVersion });
  return (
    <>
      <MarketingHeader current="/updates" header={header} />
      <main className="mx-auto w-full max-w-[1200px] px-5 pb-24 pt-10 md:px-12 md:pt-14">
        <div className="flex flex-col gap-3 pb-10 md:pb-14">
          <h1 className="font-head text-[44px] font-normal leading-[1] tracking-[-.015em] md:text-[64px]">{settings.title}</h1>
          {settings.intro ? <p className="max-w-[52ch] text-[17px] leading-[27px] text-secondary">{settings.intro}</p> : null}
        </div>
        <UpdatesBody
          initial={view.releases}
          hasMore={view.hasMore}
          all={all}
          matching={filtered.map((r) => r.version)}
          types={presentTypes(releases)}
          type={type}
          focusVersion={focusVersion}
          showTypeFilter={settings.showTypeFilter}
        />
      </main>
    </>
  );
}
