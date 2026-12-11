import { useEffect, useId, useRef, useState } from "react";
import type { TimelineChangesFocus } from "../../../hooks/useTimelineInteraction";
import {
  resolveTimelineLabels,
  timelineCommitHref,
  timelineDate,
} from "../../../utils/timeline";
import type { TimelineLabels } from "../../../utils/timeline";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { MilestoneMediaGallery } from "./MilestoneMediaGallery";
import type { Milestone, TimelineSource } from "./Timeline";
import "./MilestoneChanges.css";

export function MilestoneChanges({
  milestone: m,
  sources,
  selectedEvidenceId,
  onHighlightEvidence,
  onOpenMedia,
  activeMediaId,
  focusSection,
  labels,
}: {
  milestone: Milestone;
  sources: readonly TimelineSource[];
  selectedEvidenceId?: string;
  onHighlightEvidence?: (id?: string) => void;
  onOpenMedia?: (mediaId: string) => void;
  activeMediaId?: string;
  focusSection?: TimelineChangesFocus;
  labels?: TimelineLabels;
}) {
  const resolvedLabels = resolveTimelineLabels(labels);
  const changesHeading = useId();
  const mediaHeadingRef = useRef<HTMLHeadingElement>(null);
  const [hovered, setHovered] = useState<string>();
  const [focused, setFocused] = useState<string>();
  const [mediaHighlighted, setMediaHighlighted] = useState<string>();
  const [pinned, setPinned] = useState<string>();
  const highlighted = hovered ?? focused ?? mediaHighlighted ?? pinned;
  useEffect(() => {
    onHighlightEvidence?.(highlighted);
  }, [onHighlightEvidence, highlighted]);
  useEffect(() => {
    if (focusSection !== "media" || !mediaHeadingRef.current) return;
    mediaHeadingRef.current.scrollIntoView({
      block: "nearest",
      behavior: "instant",
    });
    mediaHeadingRef.current.focus({ preventScroll: true });
  }, [focusSection, m.id]);
  const sourceLabel = (sourceId: string) =>
    sources.find((source) => source.id === sourceId)?.label ?? sourceId;
  const singleSource = m.evidence[0]?.sourceId;
  const sharedSource = m.evidence.every(
    (change) => change.sourceId === singleSource,
  );
  const allPersonal =
    m.evidence.length > 0 &&
    m.evidence.every((change) => change.personalContribution);
  const hasEvidence = m.evidence.length > 0;
  const hasMedia = Boolean(m.media?.length && onOpenMedia);

  if (!hasEvidence && !hasMedia) return null;

  return (
    <div className="milestone-changes">
      {hasEvidence && (
        <>
          <div className="milestone-changes-heading">
            <h4 id={changesHeading}>
              {m.evidence.length}{" "}
              {m.evidence.length === 1
                ? resolvedLabels.change_singular
                : resolvedLabels.change_plural}
            </h4>
            {allPersonal && (
              <span className="milestone-attribution">
                {m.evidence.length === 1
                  ? resolvedLabels.personal_change_singular
                  : resolvedLabels.personal_change_plural}
              </span>
            )}
          </div>
          {sharedSource && singleSource && (
            <p className="milestone-source">{sourceLabel(singleSource)}</p>
          )}
          <div
            className="milestone-log"
            role="region"
            aria-labelledby={changesHeading}
            tabIndex={0}
          >
            <dl className="milestone-dates">
              {m.evidence.map((change) => {
                const href = timelineCommitHref(change.commitUrl);
                const context = [
                  !sharedSource && sourceLabel(change.sourceId),
                  !allPersonal &&
                    change.personalContribution &&
                    resolvedLabels.personal_change_singular,
                ]
                  .filter(Boolean)
                  .join(" · ");
                const date = (
                  <time dateTime={change.date}>{timelineDate(change.date)}</time>
                );
                return (
                  <div
                    key={change.id}
                    data-evidence-id={change.id}
                    data-highlighted={
                      change.id === (highlighted ?? selectedEvidenceId) || undefined
                    }
                    onPointerEnter={
                      onHighlightEvidence
                        ? (event) => {
                            if (event.pointerType !== "touch")
                              setHovered(change.id);
                          }
                        : undefined
                    }
                    onPointerLeave={
                      onHighlightEvidence ? () => setHovered(undefined) : undefined
                    }
                    onFocus={
                      onHighlightEvidence
                        ? (event) => {
                            if (event.target.matches(":focus-visible"))
                              setFocused(change.id);
                          }
                        : undefined
                    }
                    onBlur={onHighlightEvidence ? () => setFocused(undefined) : undefined}
                  >
                    <dt>
                      {onHighlightEvidence ? (
                        <Button
                          variant="text"
                          size="small"
                          aria-label={`${timelineDate(change.date)}: ${change.summary}. Highlight on the trail`}
                          aria-pressed={pinned === change.id}
                          onClick={() =>
                            setPinned((previous) =>
                              previous === change.id ? undefined : change.id,
                            )
                          }
                        >
                          {date}
                        </Button>
                      ) : (
                        date
                      )}
                    </dt>
                    <dd>
                      {href ? (
                        <a
                          className="milestone-commit-link"
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {change.summary} <Icon type="external" size={12} />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        change.summary
                      )}
                      {context && <small>{context}</small>}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </>
      )}
      {hasMedia && m.media && onOpenMedia && (
        <MilestoneMediaGallery
          media={m.media}
          heading={resolvedLabels.visual_evidence_heading}
          headingRef={focusSection === "media" ? mediaHeadingRef : undefined}
          onOpenMedia={onOpenMedia}
          activeMediaId={activeMediaId}
          highlightedEvidenceId={highlighted ?? selectedEvidenceId}
          onHighlightEvidence={onHighlightEvidence ? setMediaHighlighted : undefined}
          showTopRule={hasEvidence}
        />
      )}
    </div>
  );
}
