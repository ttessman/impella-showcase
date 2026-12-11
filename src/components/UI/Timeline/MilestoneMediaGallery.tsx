import type { RefObject } from "react";
import { assetUrl } from "../../../utils/assets";
import type { MilestoneMedia, MilestoneMediaDevice } from "./Timeline";
import "./MilestoneMediaGallery.css";

const DEVICE_LABELS: Record<Exclude<MilestoneMediaDevice, "none">, string> = {
  desktop: "Desktop",
  mobile: "Mobile",
  document: "Diagram",
};

function formatDeviceLabel(device?: MilestoneMediaDevice) {
  return device && device !== "none" ? DEVICE_LABELS[device] : undefined;
}

export function MilestoneMediaGallery({
  media,
  heading = "Visual evidence",
  headingRef,
  onOpenMedia,
  activeMediaId,
  highlightedEvidenceId,
  onHighlightEvidence,
  showTopRule = false,
}: {
  media: readonly MilestoneMedia[];
  heading?: string;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  onOpenMedia: (mediaId: string) => void;
  activeMediaId?: string;
  highlightedEvidenceId?: string;
  onHighlightEvidence?: (evidenceId?: string) => void;
  showTopRule?: boolean;
}) {
  if (media.length === 0) return null;

  return (
    <section
      className="milestone-media-gallery"
      data-top-rule={showTopRule || undefined}
    >
      <div className="milestone-media-heading">
        <h4 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>
          {heading}
        </h4>
        <span className="milestone-media-count">{media.length}</span>
      </div>
      <ul className="milestone-media-grid">
        {media.map((item) => {
          const deviceLabel = formatDeviceLabel(item.device);
          const evidenceHighlighted = Boolean(
            item.evidenceId && item.evidenceId === highlightedEvidenceId,
          );
          return (
            <li key={item.id}>
              <button
                type="button"
                className="milestone-media-tile"
                data-media-id={item.id}
                data-active={item.id === activeMediaId || undefined}
                data-evidence-highlighted={evidenceHighlighted || undefined}
                aria-haspopup="dialog"
                aria-label={`Expand ${item.title}`}
                onClick={() => onOpenMedia(item.id)}
                onPointerEnter={
                  onHighlightEvidence && item.evidenceId
                    ? (event) => {
                        if (event.pointerType !== "touch")
                          onHighlightEvidence(item.evidenceId);
                      }
                    : undefined
                }
                onPointerLeave={
                  onHighlightEvidence && item.evidenceId
                    ? () => onHighlightEvidence(undefined)
                    : undefined
                }
                onFocus={
                  onHighlightEvidence && item.evidenceId
                    ? (event) => {
                        if (event.currentTarget.matches(":focus-visible"))
                          onHighlightEvidence(item.evidenceId);
                      }
                    : undefined
                }
                onBlur={
                  onHighlightEvidence && item.evidenceId
                    ? () => onHighlightEvidence(undefined)
                    : undefined
                }
              >
                <span className="milestone-media-thumb">
                  <img
                    src={assetUrl(item.src)}
                    alt=""
                    width={item.width}
                    height={item.height}
                    loading="lazy"
                  />
                  {deviceLabel && (
                    <span className="milestone-media-chip">{deviceLabel}</span>
                  )}
                </span>
                <span className="milestone-media-meta">
                  <strong>{item.title}</strong>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
