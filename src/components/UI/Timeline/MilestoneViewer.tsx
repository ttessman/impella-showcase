import { timelineMonth } from "../../../utils/timeline";
import { MilestoneChanges } from "./MilestoneChanges";
import type { Milestone, TimelineSource } from "./Timeline";
import "./MilestoneViewer.css";

export function MilestoneViewer({
  milestone: m,
  sources,
  endNote,
  showChanges = true,
  changesOnly = false,
  selectedEvidenceId,
  onHighlightEvidence,
}: {
  milestone: Milestone;
  sources: readonly TimelineSource[];
  endNote?: string;
  showChanges?: boolean;
  changesOnly?: boolean;
  selectedEvidenceId?: string;
  onHighlightEvidence?: (id?: string) => void;
}) {
  return (
    <article className="milestone-viewer" aria-label={m.title}>
      <div className="milestone-period">
        Milestone / {timelineMonth(m.start)}
        {m.end !== m.start && ` – ${timelineMonth(m.end)}`}
      </div>
      <h3>{m.label ?? m.title}</h3>
      {!changesOnly && (
        <>
          <p>{m.outcome}</p>
          {endNote && <p className="milestone-end-note">{endNote}</p>}
          {m.contribution && (
            <section className="milestone-contribution">
              <h4>My contribution</h4>
              <p>{m.contribution.statement}</p>
              <small>{m.contribution.support}</small>
            </section>
          )}
        </>
      )}
      {(showChanges || changesOnly) && m.evidence.length > 0 && (
        <MilestoneChanges
          milestone={m}
          sources={sources}
          selectedEvidenceId={selectedEvidenceId}
          onHighlightEvidence={onHighlightEvidence}
        />
      )}
    </article>
  );
}
