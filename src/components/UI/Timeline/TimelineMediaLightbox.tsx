import { useEffect, useRef } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { assetUrl } from "../../../utils/assets";
import { IconButton } from "../Button/variants/IconButton";
import { Dialog, DialogClose } from "../Dialog/Dialog";
import { Icon } from "../Icon/Icon";
import type { MilestoneMedia, MilestoneMediaDevice } from "./Timeline";
import "./TimelineDialog.css";
import "./TimelineMediaLightbox.css";

const DEVICE_LABELS: Record<Exclude<MilestoneMediaDevice, "none">, string> = {
  desktop: "Desktop",
  mobile: "Mobile",
  document: "Diagram",
};

function formatDeviceLabel(device?: MilestoneMediaDevice) {
  return device && device !== "none" ? DEVICE_LABELS[device] : undefined;
}

export function TimelineMediaLightbox({
  open,
  milestoneTitle,
  items,
  activeMediaId,
  onClose,
  onSelectMedia,
  onStepMedia,
}: {
  open: boolean;
  milestoneTitle: string;
  items: readonly MilestoneMedia[];
  activeMediaId?: string;
  onClose: () => void;
  onSelectMedia: (mediaId: string) => void;
  onStepMedia: (direction: "previous" | "next") => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const activeThumbRef = useRef<HTMLButtonElement>(null);
  const foundIndex = items.findIndex((item) => item.id === activeMediaId);
  const activeIndex = foundIndex >= 0 ? foundIndex : 0;
  const activeItem = items[activeIndex];
  const hasMultiple = items.length > 1;

  useEffect(() => {
    if (!open || !hasMultiple) return;
    const dialog = bodyRef.current?.closest('[role="dialog"]');
    if (!dialog) return;
    const handleDialogKeyDown = (event: Event) => {
      const keyEvent = event as globalThis.KeyboardEvent;
      if (keyEvent.defaultPrevented) return;
      if (keyEvent.key === "ArrowLeft") {
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        onStepMedia("previous");
      } else if (keyEvent.key === "ArrowRight") {
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        onStepMedia("next");
      }
    };
    dialog.addEventListener("keydown", handleDialogKeyDown);
    return () => dialog.removeEventListener("keydown", handleDialogKeyDown);
  }, [open, hasMultiple, onStepMedia]);

  useEffect(() => {
    if (!open || !activeItem) return;
    bodyRef.current?.querySelector(".timeline-lightbox-stage")?.scrollTo({ top: 0 });
    activeThumbRef.current?.scrollIntoView({
      behavior: "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }, [open, activeItem]);

  if (!activeItem) return null;

  const deviceLabel = formatDeviceLabel(activeItem.device);
  const dialogSize =
    activeItem.dialogSize ??
    (activeItem.device === "desktop" || activeItem.device === "document"
      ? "large"
      : "default");

  const handleBodyKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      onStepMedia("previous");
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      onStepMedia("next");
    }
  };

  return (
    <Dialog
      state={{
        open: open && Boolean(activeItem),
        onOpenChange: (next) => {
          if (!next) onClose();
        },
      }}
      size={dialogSize}
      className="timeline-dialog timeline-surface timeline-media-lightbox"
      definition={{ title: activeItem.title }}
      slots={{
        header: (
          <div className="timeline-lightbox-header">
            <span className="timeline-lightbox-kicker">{milestoneTitle}</span>
            <div className="timeline-lightbox-title-row">
              <h3>{activeItem.title}</h3>
              {deviceLabel && (
                <span className="timeline-lightbox-badge">{deviceLabel}</span>
              )}
            </div>
          </div>
        ),
        actions: (
          <DialogClose asChild>
            <IconButton
              className="timeline-dismiss"
              size="small"
              label="Close visual evidence"
              tooltip={false}
            >
              <Icon type="close" size={16} />
            </IconButton>
          </DialogClose>
        ),
        body: (
          <div
            ref={bodyRef}
            className="timeline-lightbox-body"
            data-has-caption={Boolean(activeItem.caption) || undefined}
            onKeyDown={hasMultiple ? handleBodyKeyDown : undefined}
          >
            <div
              className="timeline-lightbox-stage"
              data-device={activeItem.device}
            >
              <img
                src={assetUrl(activeItem.src)}
                alt={activeItem.alt}
                width={activeItem.width}
                height={activeItem.height}
                style={
                  {
                    "--image-natural-width": `${activeItem.width}px`,
                  } as CSSProperties
                }
              />
            </div>
            {activeItem.caption && (
              <p className="timeline-lightbox-caption">{activeItem.caption}</p>
            )}
          </div>
        ),
        footer: hasMultiple ? (
          <div className="timeline-lightbox-footer">
            <IconButton
              variant="secondary"
              size="small"
              className="timeline-lightbox-step"
              label="Previous image"
              tooltip="Previous image"
              tooltipClassName="timeline-hud-tooltip timeline-surface"
              tooltipTrackingKey="timeline.lightbox-prev"
              title="Previous image"
              onClick={() => onStepMedia("previous")}
            >
              <Icon type="collapse" size={14} />
            </IconButton>
            <div
              className="timeline-lightbox-strip"
              role="group"
              aria-label="Visual evidence items"
            >
              {items.map((item, index) => {
                const isCurrent = item.id === activeItem.id;
                return (
                  <button
                    key={item.id}
                    ref={isCurrent ? activeThumbRef : undefined}
                    type="button"
                    className="timeline-lightbox-thumb-button"
                    aria-pressed={isCurrent}
                    aria-label={`Show ${item.title} (${index + 1} of ${items.length})`}
                    title={item.title}
                    data-active={isCurrent || undefined}
                    onClick={() => onSelectMedia(item.id)}
                  >
                    <img
                      src={assetUrl(item.src)}
                      alt=""
                      width={item.width}
                      height={item.height}
                      loading="lazy"
                    />
                  </button>
                );
              })}
            </div>
            <span className="timeline-lightbox-counter" aria-live="polite">
              {activeIndex + 1} / {items.length}
            </span>
            <IconButton
              variant="secondary"
              size="small"
              className="timeline-lightbox-step"
              label="Next image"
              tooltip="Next image"
              tooltipClassName="timeline-hud-tooltip timeline-surface"
              tooltipTrackingKey="timeline.lightbox-next"
              title="Next image"
              onClick={() => onStepMedia("next")}
            >
              <Icon type="expand" size={14} />
            </IconButton>
          </div>
        ) : undefined,
      }}
    />
  );
}
