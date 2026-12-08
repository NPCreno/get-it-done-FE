import { bentoCopy } from "../../content/copy";
import { formatRange } from "../../getDeveloperData";
import type { Experience, TileLayout } from "../../types";
import { Tile } from "./BentoGrid";

/** Jobs newest first: date range, title, company, one line. Under 760px the one-liners and the LinkedIn link hide. */
export function ExperienceTile({ experiences, linkedin, layout, index }: { experiences: Experience[]; linkedin?: string; layout: TileLayout; index: number }) {
  return (
    <Tile id="exp" data-spy="exp" span={layout} rows={layout.rows} tone={layout.tone} index={index} className="b-exp">
      <span className="b-label">{bentoCopy.experience.label}</span>
      <ol className="b-jobs">
        {experiences.map((job) => (
          <li key={job.id} className="b-job">
            <span className="b-job-when">{formatRange(job.start, job.end, bentoCopy.experience.now, job.location)}</span>
            <span className="b-job-title">{job.title}</span>
            <span className="b-job-company">{job.company}</span>
            {job.highlights[0] && <p className="b-job-line b-wide-only">{job.highlights[0]}</p>}
          </li>
        ))}
      </ol>
      {linkedin && (
        <a href={linkedin} className="b-link b-exp-more b-wide-only">
          {bentoCopy.experience.fullHistory}
        </a>
      )}
    </Tile>
  );
}
