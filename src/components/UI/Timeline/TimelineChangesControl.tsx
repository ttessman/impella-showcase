import type { RefObject } from "react";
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
  stacked,
  width,
  panelRef,
  open,
  onOpenChange,
  disabled,
}: {
  milestone: Milestone;
  sources: readonly TimelineSource[];
  selectedEvidenceId?: string;
  onHighlightEvidence?: (id?: string) => void;
  stacked: boolean;
  width: number;
  panelRef: RefObject<HTMLDivElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  disabled: boolean;
}) {
  const count = milestone.evidence.length;
  const countLabel = `${count} ${count === 1 ? "change" : "changes"}`;
  const title = `${milestone.label ?? milestone.title} changes`;
  const changes = (
    <MilestoneChanges
      milestone={milestone}
      sources={sources}
      selectedEvidenceId={selectedEvidenceId}
      onHighlightEvidence={onHighlightEvidence}
    />
  );

  if (stacked) {
    return (
      <>
        <IconButton
          className="timeline-show-changes"
          variant="secondary"
          label={`View ${countLabel}`}
          tooltip={false}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            onOpenChange(true);
          }}
        >
          <Icon type="map-layers" size={16} />
        </IconButton>
        <TimelineDialog
          title={title}
          width={width}
          state={{ open, onOpenChange }}
        >
          {changes}
        </TimelineDialog>
      </>
    );
  }

  return (
    <Dropdown
      label={title}
      side="left"
      anchorRef={panelRef}
      style={{ width: `min(24rem, ${width * 0.34}px)` }}
      open={open}
      onOpenChange={onOpenChange}
      className="timeline-changes-popover timeline-surface"
      trigger={
        <Button
          variant="secondary"
          aria-label={`View ${countLabel}`}
          disabled={disabled}
        >
          <Icon type="map-layers" size={14} /> {countLabel}
        </Button>
      }
    >
      <header className="timeline-changes-heading">
        <h4>{title}</h4>
        <IconButton
          className="timeline-dismiss"
          size="small"
          data-dropdown-item
          label={`Close ${title.toLowerCase()}`}
          tooltip={false}
          onClick={() => onOpenChange(false)}
        >
          <Icon type="close" size={16} />
        </IconButton>
      </header>
      {changes}
    </Dropdown>
  );
}
