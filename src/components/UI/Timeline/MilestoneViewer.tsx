import type { TimelineChangesFocus } from "../../../hooks/useTimelineInteraction";
import { resolveTimelineLabels, timelineMonth } from "../../../utils/timeline";
import type { TimelineLabels } from "../../../utils/timeline";
import { MilestoneChanges } from "./MilestoneChanges";
import type { Milestone, TimelineSource } from "./Timeline";
import "./MilestoneViewer.css";

export function MilestoneViewer({
  id,
  "data-bundle-name": bundleName,
  milestone: m,
  sources,
  endNote,
  showChanges = true,
  changesOnly = false,
  selectedEvidenceId,
  onHighlightEvidence,
  onOpenMedia,
  activeMediaId,
  changesFocus,
  labels,
}: {
  id?: string;
  "data-bundle-name"?: string;
  milestone: Milestone;
  sources: readonly TimelineSource[];
  endNote?: string;
  showChanges?: boolean;
  changesOnly?: boolean;
  selectedEvidenceId?: string;
  onHighlightEvidence?: (id?: string) => void;
  onOpenMedia?: (mediaId: string) => void;
  activeMediaId?: string;
  changesFocus?: TimelineChangesFocus;
  labels?: TimelineLabels;
}) {
  const resolvedLabels = resolveTimelineLabels(labels);
  const hasReverseContent =
    m.evidence.length > 0 || Boolean(m.media?.length && onOpenMedia);
  return (
    <article
      id={id}
      data-bundle-name={bundleName}
      className="milestone-viewer"
      aria-label={m.title}
    >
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
              <h4>{resolvedLabels.contribution_heading}</h4>
              <p>{m.contribution.statement}</p>
              <small>{m.contribution.support}</small>
            </section>
          )}
        </>
      )}
      {(showChanges || changesOnly) && hasReverseContent && (
        <MilestoneChanges
          milestone={m}
          sources={sources}
          selectedEvidenceId={selectedEvidenceId}
          onHighlightEvidence={onHighlightEvidence}
          onOpenMedia={onOpenMedia}
          activeMediaId={activeMediaId}
          focusSection={changesFocus}
          labels={labels}
        />
      )}
    </article>
  );
}
