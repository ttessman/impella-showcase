import * as Popover from "@radix-ui/react-popover";
import { useId } from "react";
import { useOverlayMotion } from "../../../hooks/useOverlayMotion";
import type { usePreviewPopover } from "../../../hooks/usePreviewPopover";
import { Button } from "../Button/Button";
import { IconButton } from "../Button/variants/IconButton";
import { Icon } from "../Icon/Icon";
import { TimelineDialog } from "./TimelineDialog";
import "./TimelineControls.css";

type TimelineControlsProps = {
  help: ReturnType<typeof usePreviewPopover>;
  stacked: boolean;
  width: number;
  is3D?: boolean;
  canPan: boolean;
  canCancelTravel: boolean;
  inspecting: boolean;
  hasPanel: boolean;
  hasSelection: boolean;
  hasEvidence: boolean;
  hasMultipleMilestones: boolean;
  viewAdjusted: boolean;
  onRecenter: () => void;
};

export function TimelineControls({
  help,
  stacked,
  width,
  is3D = true,
  canPan,
  canCancelTravel,
  inspecting,
  hasPanel,
  hasSelection,
  hasEvidence,
  hasMultipleMilestones,
  viewAdjusted,
  onRecenter,
}: TimelineControlsProps) {
  const {
    open: helpOpen,
    trigger: helpTrigger,
    content: helpContent,
    onOpenChange: onHelpOpenChange,
    focus: focusHelp,
    show: showHelp,
    close: closeHelp,
    toggle: toggleHelp,
    cancelClose: keepHelpOpen,
    scheduleClose: scheduleHelpClose,
  } = help;
  const controlsMotion = useOverlayMotion(
    helpOpen ? "enter" : hasSelection ? "hide" : "exit",
    "timeline.controls",
  );
  const dialogId = useId();

  if (stacked) {
    return (
      <div className="timeline-hud-actions">
        <IconButton
          className="timeline-help-button timeline-menu-button"
          variant="text"
          size="small"
          label="Map options"
          tooltip={false}
          aria-haspopup="dialog"
          aria-expanded={helpOpen}
          aria-controls={dialogId}
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            onHelpOpenChange(true);
          }}
        >
          <Icon type="more" size={18} />
        </IconButton>
        <TimelineDialog
          id={dialogId}
          state={{ open: helpOpen, onOpenChange: onHelpOpenChange }}
          width={width}
          title="Map options"
          actions={
            is3D ? (
              <Button variant="secondary" disabled={!canPan} onClick={onRecenter}>
                <Icon type="recenter-view" size={14} /> Reset view
              </Button>
            ) : undefined
          }
        >
          <h4 className="timeline-controls-title">Controls</h4>
          <dl className="timeline-touch-controls">
            <div>
              <dt><Icon type="swipe-left" size={18} /> Swipe</dt>
              <dd>
                Swipe left on the map or details to advance. Swipe right to go back.
              </dd>
            </div>
            <div>
              <dt><Icon type="timeline-scrubber" size={18} /> Scrub</dt>
              <dd>Drag the scrubber to preview. Release or tap a marker or tick to visit.</dd>
            </div>
            {is3D && canPan && (
              <>
                <div>
                  <dt><Icon type="pan-map" size={18} /> Pan</dt>
                  <dd>Drag with two fingers in the overview.</dd>
                </div>
                <div>
                  <dt><Icon type="orbit-map" size={18} /> Rotate</dt>
                  <dd>Drag with two or more fingers around a selected marker.</dd>
                </div>
                <div>
                  <dt><Icon type="pinch-zoom" size={18} /> Zoom</dt>
                  <dd>Pinch to zoom out or spread two fingers to zoom in.</dd>
                </div>
              </>
            )}
          </dl>
        </TimelineDialog>
      </div>
    );
  }

  return (
    <div className="timeline-hud-actions">
      {is3D && canPan && viewAdjusted && (
        <IconButton
          label="Recenter view"
          tooltip={hasPanel || helpOpen ? false : undefined}
          variant="text"
          size="small"
          className="timeline-help-button"
          tooltipTrackingKey="timeline.recenter"
          tooltipClassName="timeline-hud-tooltip timeline-surface"
          onClick={onRecenter}
        >
          <Icon type="recenter-view" size={16} />
        </IconButton>
      )}
      <Popover.Root open={helpOpen} onOpenChange={onHelpOpenChange}>
        <Popover.Trigger
          asChild
          ref={helpTrigger}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") showHelp();
          }}
          onPointerLeave={scheduleHelpClose}
          onFocus={focusHelp}
          onBlur={(event) => {
            if (!helpContent.current?.contains(event.relatedTarget))
              closeHelp();
          }}
          onClick={(event) => {
            event.preventDefault();
            toggleHelp();
          }}
        >
          <IconButton
            className="timeline-help-button"
            variant="text"
            size="small"
            label="Controls"
            tooltip={false}
          >
            <Icon type="info" size={18} />
          </IconButton>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="timeline-help-popup timeline-surface"
            {...controlsMotion}
            ref={helpContent}
            aria-label="Timeline controls"
            side="bottom"
            align="end"
            sideOffset={4}
            collisionPadding={8}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              closeHelp(true);
            }}
            onPointerEnter={keepHelpOpen}
            onPointerLeave={scheduleHelpClose}
          >
            <dl aria-label="Map shortcuts">
              {is3D && canPan && (
                <>
                  <dt className="timeline-mouse-gesture">Drag</dt>
                  <dd className="timeline-mouse-gesture">Pan the map</dd>
                  {inspecting && (
                    <>
                      <dt className="timeline-mouse-gesture">Ctrl + drag</dt>
                      <dd className="timeline-mouse-gesture">
                        Orbit this marker
                      </dd>
                    </>
                  )}
                </>
              )}
              {hasEvidence && (
                <>
                  <dt>↑ ↓</dt>
                  <dd>Preview changes at a focused stop</dd>
                </>
              )}
              {hasMultipleMilestones && (
                <>
                  <dt>Hover / ← →</dt>
                  <dd>Preview a stop on the timeline</dd>
                  <dt className="timeline-touch-gesture">Swipe left / right</dt>
                  <dd className="timeline-touch-gesture">Visit the next or previous milestone</dd>
                </>
              )}
              {(!inspecting || hasMultipleMilestones) && (
                <>
                  <dt>Click / tap / Enter</dt>
                  <dd>Visit a milestone</dd>
                </>
              )}
              {(inspecting || canCancelTravel) && (
                <>
                  <dt>Esc</dt>
                  <dd>
                    {inspecting ? "Close milestone details" : "Cancel travel"}
                  </dd>
                </>
              )}
            </dl>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
