import { useEffect, useState } from "react";
import type { ComponentType } from "react";
import { resolveTimelineLabels, timelineMonth } from "../../../utils/timeline";
import { Button } from "../Button/Button";
import type { TimelineMarkerProps, TimelineSceneProps } from "./Timeline";
import "./ScrubberScene.css";

export type ScrubberSceneProps = Omit<TimelineSceneProps, "Marker"> & {
  Marker?: ComponentType<TimelineMarkerProps>;
};

export function ScrubberScene({
  milestones,
  stacked = false,
  showIntro = true,
  position,
  labels,
  focusedMilestoneId,
  onHoverMilestone,
  activeEvidenceId,
  activeEvidenceMilestoneId,
  onSelect,
  onArrive,
}: ScrubberSceneProps) {
  const [hoveredId, setHoveredId] = useState<string>();
  const resolvedLabels = resolveTimelineLabels(labels);
  const transitionId =
    "transitionId" in position ? position.transitionId : undefined;

  useEffect(() => {
    if (transitionId !== undefined) {
      onArrive(transitionId);
    }
  }, [transitionId, onArrive]);

  const activeId =
    "toId" in position
      ? position.toId
      : position.phase === "inspecting"
        ? position.milestoneId
        : undefined;

  return (
    <div
      className="scrubber-scene"
      data-stacked={stacked || undefined}
      data-inspecting={position.phase === "inspecting" || undefined}
    >
      <div className="scrubber-scene-horizon" aria-hidden="true" />
      <ol className="scrubber-scene-track" aria-label={resolvedLabels.section_label}>
        {milestones.map((milestone, index) => {
          const selected = activeId === milestone.id;
          const isHovered = hoveredId === milestone.id;
          const focused = isHovered || focusedMilestoneId === milestone.id;
          const startCue =
            showIntro &&
            index === 0 &&
            position.phase === "overview" &&
            !hoveredId &&
            !focusedMilestoneId;
          const stopLabel = milestone.label ?? milestone.title;
          const stopMonth = timelineMonth(milestone.start);
          const changeCount = milestone.evidence.length;
          const changeText =
            changeCount > 0
              ? `, ${changeCount} ${
                  changeCount === 1
                    ? resolvedLabels.change_singular
                    : resolvedLabels.change_plural
                }`
              : "";

          return (
            <li
              key={milestone.id}
              className="scrubber-scene-node"
              data-selected={selected || undefined}
              data-focused={focused || undefined}
              data-hovered={isHovered || undefined}
              data-start-cue={startCue || undefined}
            >
              <Button
                variant="text"
                size="small"
                className="scrubber-scene-stop"
                data-scene-waypoint={milestone.id}
                data-selected={selected || undefined}
                data-focused={focused || undefined}
                data-hovered={isHovered || undefined}
                aria-current={selected ? "step" : undefined}
                aria-label={`${stopLabel}, ${stopMonth}${changeText}`}
                onPointerEnter={(event) => {
                  if (event.pointerType === "touch") return;
                  setHoveredId(milestone.id);
                  onHoverMilestone?.(milestone.id);
                }}
                onPointerLeave={() => {
                  setHoveredId((previous) =>
                    previous === milestone.id ? undefined : previous,
                  );
                  onHoverMilestone?.(undefined);
                }}
                onClick={() => onSelect(milestone.id)}
              >
                <span className="scrubber-scene-evidence" aria-hidden="true">
                  {milestone.evidence.map((change) => {
                    const highlighted =
                      (activeEvidenceMilestoneId
                        ? activeEvidenceMilestoneId === milestone.id
                        : selected) && activeEvidenceId === change.id;
                    return (
                      <span
                        key={change.id}
                        className="scrubber-scene-dot"
                        data-personal={
                          change.personalContribution || undefined
                        }
                        data-highlighted={highlighted || undefined}
                      />
                    );
                  })}
                </span>
                <span className="scrubber-scene-gem" aria-hidden="true" />
                <span className="scrubber-scene-meta">
                  <span className="scrubber-scene-label">{stopLabel}</span>
                  <time
                    className="scrubber-scene-date"
                    dateTime={milestone.start}
                  >
                    {stopMonth}
                  </time>
                </span>
              </Button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
