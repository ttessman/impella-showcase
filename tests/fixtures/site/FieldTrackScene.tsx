import { useEffect } from "react";
import type { TimelineSceneProps } from "../../../src/components/UI/Timeline/Timeline";
import { timelineMonth } from "../../../src/utils/timeline";

function monthRange(start: string, end: string) {
  const first = timelineMonth(start);
  const last = timelineMonth(end);
  return first === last ? first : `${first} – ${last}`;
}

export function FieldTrackScene({
  milestones,
  stacked,
  position,
  reducedMotion,
  focusedMilestoneId,
  onHoverMilestone,
  onSelect,
  onArrive,
}: TimelineSceneProps) {
  const transitionId =
    "transitionId" in position ? position.transitionId : undefined;
  useEffect(() => {
    if (transitionId !== undefined) onArrive(transitionId);
  }, [onArrive, transitionId]);

  const selectedId =
    position.phase === "inspecting"
      ? position.milestoneId
      : "toId" in position
        ? position.toId
        : undefined;

  return (
    <div
      className="field-track-scene"
      data-stacked={stacked || undefined}
      data-reduced-motion={reducedMotion || undefined}
      data-inspecting={Boolean(selectedId) || undefined}
    >
      <div className="field-track-rail" aria-hidden="true" />
      <ol className="field-track-list" aria-label="Field track waypoints">
        {milestones.map((milestone, index) => {
          const name = milestone.label ?? milestone.title;
          const period = monthRange(milestone.start, milestone.end);
          const active = selectedId === milestone.id;
          const focused = focusedMilestoneId === milestone.id;
          return (
            <li key={milestone.id} className="field-track-stop">
              <button
                type="button"
                className="field-track-waypoint"
                data-field-waypoint={milestone.id}
                data-active={active || undefined}
                data-focused={focused || undefined}
                aria-pressed={active}
                aria-label={`Inspect ${name} (${period})`}
                onClick={() => onSelect(milestone.id)}
                onMouseEnter={() => onHoverMilestone?.(milestone.id)}
                onMouseLeave={() => onHoverMilestone?.(undefined)}
                onFocus={() => onHoverMilestone?.(milestone.id)}
                onBlur={() => onHoverMilestone?.(undefined)}
              >
                <span className="field-track-index" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="field-track-dot" aria-hidden="true" />
                <span className="field-track-label">{name}</span>
                <time className="field-track-period">{period}</time>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
