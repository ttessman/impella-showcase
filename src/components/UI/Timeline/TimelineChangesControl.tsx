import type { RefObject } from "react";
import type { TimelineChangesFocus } from "../../../hooks/useTimelineInteraction";
import { resolveTimelineLabels } from "../../../utils/timeline";
import type { TimelineLabels } from "../../../utils/timeline";
import { Button } from "../Button/Button";
import { IconButton } from "../Button/variants/IconButton";
import { Icon } from "../Icon/Icon";
import { Dropdown } from "../Popover/Dropdown";
import { MilestoneChanges } from "./MilestoneChanges";
import { TimelineDialog } from "./TimelineDialog";
import type { Milestone, TimelineSource } from "./Timeline";
import "./TimelineChangesControl.css";

export function TimelineChangesControl({
  milestone,
  sources,
  selectedEvidenceId,
  onHighlightEvidence,
  onOpenMediaLightbox,
  activeMediaId,
  lightboxOpen = false,
  changesFocus,
  stacked,
  width,
  panelRef,
  inlineBodyId,
  inlineTriggerRef,
  mediaTriggerRef,
  open,
  onOpenChanges,
  onOpenMedia,
  onCloseChanges,
  disabled,
  labels,
}: {
  milestone: Milestone;
  sources: readonly TimelineSource[];
  selectedEvidenceId?: string;
  onHighlightEvidence?: (id?: string) => void;
  onOpenMediaLightbox?: (mediaId: string) => void;
  activeMediaId?: string;
  lightboxOpen?: boolean;
  changesFocus?: TimelineChangesFocus;
  stacked: boolean;
  width: number;
  panelRef: RefObject<HTMLDivElement | null>;
  inlineBodyId?: string;
  inlineTriggerRef?: RefObject<HTMLButtonElement | null>;
  mediaTriggerRef?: RefObject<HTMLButtonElement | null>;
  open: boolean;
  onOpenChanges: () => void;
  onOpenMedia: () => void;
  onCloseChanges: () => void;
  disabled: boolean;
  labels?: TimelineLabels;
}) {
  const resolvedLabels = resolveTimelineLabels(labels);
  const count = milestone.evidence.length;
  const mediaCount = milestone.media?.length ?? 0;
  const hasChanges = count > 0;
  const hasMedia = mediaCount > 0;

  if (!hasChanges && !hasMedia) return null;

  const countLabel = `${count} ${
    count === 1 ? resolvedLabels.change_singular : resolvedLabels.change_plural
  }`;
  const mediaCountLabel = `${mediaCount} ${
    mediaCount === 1
      ? resolvedLabels.media_singular
      : resolvedLabels.media_plural
  }`;
  const mediaTriggerLabel = `View ${mediaCountLabel}`;
  const primaryLabel = hasChanges ? `View ${countLabel}` : mediaTriggerLabel;
  const milestoneTitle = milestone.label ?? milestone.title;
  const title = hasChanges
    ? `${milestoneTitle} ${resolvedLabels.change_plural}`
    : `${milestoneTitle} ${resolvedLabels.visual_evidence_heading.toLowerCase()}`;

  if (inlineBodyId) {
    if (open) {
      return (
        <Button
          ref={inlineTriggerRef}
          variant="secondary"
          aria-controls={inlineBodyId}
          aria-expanded={true}
          disabled={disabled}
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            onCloseChanges();
          }}
        >
          <Icon type="collapse" size={14} />
          Back
        </Button>
      );
    }
    return (
      <>
        {hasMedia && (
          <IconButton
            ref={mediaTriggerRef}
            className="timeline-media-trigger"
            variant="secondary"
            label={mediaTriggerLabel}
            tooltip={mediaTriggerLabel}
            tooltipClassName="timeline-hud-tooltip timeline-surface"
            tooltipTrackingKey="timeline.media"
            title={mediaTriggerLabel}
            aria-controls={inlineBodyId}
            aria-expanded={false}
            disabled={disabled}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              onOpenMedia();
            }}
          >
            <Icon type="media" size={15} />
          </IconButton>
        )}
        {hasChanges && (
          <IconButton
            ref={inlineTriggerRef}
            className="timeline-show-changes"
            variant="secondary"
            label={primaryLabel}
            tooltip={primaryLabel}
            tooltipClassName="timeline-hud-tooltip timeline-surface"
            tooltipTrackingKey="timeline.changes"
            title={primaryLabel}
            aria-controls={inlineBodyId}
            aria-expanded={false}
            disabled={disabled}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              onOpenChanges();
            }}
          >
            <Icon type="map-layers" size={16} />
          </IconButton>
        )}
      </>
    );
  }

  const changes = (
    <MilestoneChanges
      milestone={milestone}
      sources={sources}
      selectedEvidenceId={selectedEvidenceId}
      onHighlightEvidence={onHighlightEvidence}
      onOpenMedia={onOpenMediaLightbox}
      activeMediaId={activeMediaId}
      focusSection={changesFocus}
      labels={labels}
    />
  );

  if (stacked) {
    return (
      <>
        <IconButton
          className="timeline-show-changes"
          variant="secondary"
          label={primaryLabel}
          tooltip={false}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            onOpenChanges();
          }}
        >
          <Icon type={hasChanges ? "map-layers" : "media"} size={16} />
        </IconButton>
        <TimelineDialog
          title={title}
          width={width}
          state={{
            open,
            onOpenChange: (next) => {
              if (next) onOpenChanges();
              else if (!lightboxOpen) onCloseChanges();
            },
          }}
        >
          {changes}
        </TimelineDialog>
      </>
    );
  }

  const primaryTrigger = (
    <IconButton
      ref={hasChanges ? undefined : mediaTriggerRef}
      className={hasChanges ? "timeline-show-changes" : "timeline-media-trigger"}
      variant="secondary"
      label={primaryLabel}
      tooltip={false}
      title={primaryLabel}
      disabled={disabled}
    >
      <Icon type={hasChanges ? "map-layers" : "media"} size={hasChanges ? 16 : 15} />
    </IconButton>
  );

  return (
    <>
      {hasChanges && hasMedia && (
        <IconButton
          ref={mediaTriggerRef}
          className="timeline-media-trigger"
          variant="secondary"
          label={mediaTriggerLabel}
          tooltip={mediaTriggerLabel}
          tooltipClassName="timeline-hud-tooltip timeline-surface"
          tooltipTrackingKey="timeline.media"
          title={mediaTriggerLabel}
          disabled={disabled}
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            onOpenMedia();
          }}
        >
          <Icon type="media" size={15} />
        </IconButton>
      )}
      <Dropdown
        label={title}
        side="left"
        sideOffset={28}
        anchorRef={panelRef}
        style={{ width: `min(21rem, ${width * 0.3}px)` }}
        open={open}
        onOpenChange={(next) => {
          if (next) onOpenChanges();
          else if (!lightboxOpen) onCloseChanges();
        }}
        className="timeline-changes-popover timeline-surface"
        trigger={primaryTrigger}
      >
        <header className="timeline-changes-heading">
          <h4>{title}</h4>
          <IconButton
            className="timeline-dismiss"
            size="small"
            data-dropdown-item
            label={`Close ${title.toLowerCase()}`}
            tooltip={false}
            onClick={onCloseChanges}
          >
            <Icon type="close" size={16} />
          </IconButton>
        </header>
        {changes}
      </Dropdown>
    </>
  );
}
