import { useEffect, useId, useState } from "react";
import { timelineCommitHref, timelineDate } from "../../../utils/timeline";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import type { Milestone, TimelineSource } from "./Timeline";
import "./MilestoneChanges.css";

export function MilestoneChanges({
  milestone: m,
  sources,
  selectedEvidenceId,
  onHighlightEvidence,
}: {
  milestone: Milestone;
  sources: readonly TimelineSource[];
  selectedEvidenceId?: string;
  onHighlightEvidence?: (id?: string) => void;
}) {
  const changesHeading = useId();
  const [hovered, setHovered] = useState<string>();
  const [focused, setFocused] = useState<string>();
  const [pinned, setPinned] = useState<string>();
  const highlighted = hovered ?? focused ?? pinned;
  useEffect(() => {
    onHighlightEvidence?.(highlighted);
  }, [onHighlightEvidence, highlighted]);
  const sourceLabel = (sourceId: string) =>
    sources.find((source) => source.id === sourceId)?.label ?? sourceId;
  const singleSource = m.evidence[0]?.sourceId;
  const sharedSource = m.evidence.every(
    (change) => change.sourceId === singleSource,
  );
  return (
    <div className="milestone-changes">
      <div className="milestone-changes-heading">
        <h4 id={changesHeading}>
          {m.evidence.length} {m.evidence.length === 1 ? "change" : "changes"}
        </h4>
        {m.evidence.some((change) => change.personalContribution) && (
          <span className="milestone-key">
            <Icon type="contribution" size={12} /> My changes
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
                  {change.personalContribution && (
                    <span className="milestone-credit">
                      <Icon type="contribution" size={12} />
                      <span className="sr-only">My change. </span>
                    </span>
                  )}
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
                  {!sharedSource && (
                    <small>{sourceLabel(change.sourceId)}</small>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </div>
  );
}
