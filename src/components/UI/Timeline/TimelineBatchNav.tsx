import { useState } from "react";
import type { TimelineBatch } from "../../../utils/timeline";
import { Button } from "../Button/Button";
import { IconButton } from "../Button/variants/IconButton";
import { Icon } from "../Icon/Icon";
import { Dropdown } from "../Popover/Dropdown";
import "./TimelineBatchNav.css";

type TimelineBatchNavProps = {
  batches: readonly TimelineBatch[];
  activeBatchIndex: number;
  onSelectBatch: (batchIndex: number) => void;
};

/** Compact phase/window switcher for multi-batch timelines. */
export function TimelineBatchNav({
  batches,
  activeBatchIndex,
  onSelectBatch,
}: TimelineBatchNavProps) {
  const [open, setOpen] = useState(false);
  if (batches.length <= 1) return null;

  const clampedIndex = Math.max(0, Math.min(batches.length - 1, activeBatchIndex));
  const activeBatch = batches[clampedIndex];

  return (
    <div className="timeline-batch-nav" role="group" aria-label="Timeline phases">
      <IconButton
        label="Previous phase"
        tooltip={false}
        variant="text"
        size="small"
        className="timeline-batch-step"
        disabled={clampedIndex <= 0}
        onClick={() => {
          setOpen(false);
          onSelectBatch(clampedIndex - 1);
        }}
      >
        <Icon type="collapse" size={14} />
      </IconButton>
      <Dropdown
        label="Timeline phases"
        open={open}
        onOpenChange={setOpen}
        side="top"
        align="start"
        className="timeline-batch-dropdown"
        trigger={
          <Button
            variant="text"
            size="small"
            className="timeline-batch-trigger"
          >
            <span className="timeline-batch-label">{activeBatch.label}</span>
            {activeBatch.rangeLabel !== activeBatch.label && (
              <>
                {" "}
                <span className="timeline-batch-range">
                  {activeBatch.rangeLabel}
                </span>
              </>
            )}
            <Icon type="chevron-down" size={12} />
          </Button>
        }
      >
        {batches.map((batch) => (
          <Button
            key={batch.id}
            variant="text"
            size="small"
            data-dropdown-item=""
            aria-current={batch.index === clampedIndex ? "true" : undefined}
            className="timeline-batch-option"
            onClick={() => {
              setOpen(false);
              onSelectBatch(batch.index);
            }}
          >
            <span className="timeline-batch-option-label">{batch.label}</span>
            {batch.rangeLabel !== batch.label && (
              <>
                {" "}
                <span className="timeline-batch-option-range">
                  {batch.rangeLabel}
                </span>
              </>
            )}
          </Button>
        ))}
      </Dropdown>
      <IconButton
        label="Next phase"
        tooltip={false}
        variant="text"
        size="small"
        className="timeline-batch-step"
        disabled={clampedIndex >= batches.length - 1}
        onClick={() => {
          setOpen(false);
          onSelectBatch(clampedIndex + 1);
        }}
      >
        <Icon type="expand" size={14} />
      </IconButton>
    </div>
  );
}
