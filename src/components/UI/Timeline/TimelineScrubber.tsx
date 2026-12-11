import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent, RefObject } from "react";
import type { TimelinePreview } from "../../../hooks/useTimelineInteraction";
import {
  timelineDate,
  timelineMonth,
  type TimelineBatch,
} from "../../../utils/timeline";
import { Button } from "../Button/Button";
import type { Milestone, MilestoneEvidence } from "./Timeline";
import { TimelineBatchNav } from "./TimelineBatchNav";
import "./TimelineScrubber.css";

type TimelineScrubberProps = {
  rail: RefObject<HTMLElement | null>;
  width: number;
  milestones: readonly Milestone[];
  selectedId?: string;
  destinationId?: string;
  preview?: Milestone;
  previewEvidence?: MilestoneEvidence;
  scrubPreview?: TimelinePreview;
  reduced: boolean;
  batches?: readonly TimelineBatch[];
  activeBatchIndex?: number;
  onSelectBatch?: (batchIndex: number) => void;
  onCrossBatch?: (direction: "previous" | "next") => void;
  onPreviewChange: (preview?: TimelinePreview) => void;
  onVisit: (milestoneId: string, evidenceId?: string) => void;
};

type ScrubberStop = {
  milestone: Milestone;
  center: number;
  firstTick: number;
  count: number;
};

const hoverPreviewDelay = 120;

export function TimelineScrubber({
  rail,
  width,
  milestones,
  selectedId,
  destinationId,
  preview,
  previewEvidence,
  scrubPreview,
  reduced,
  batches,
  activeBatchIndex,
  onSelectBatch,
  onCrossBatch,
  onPreviewChange,
  onVisit,
}: TimelineScrubberProps) {
  const [settlingTick, setSettlingTick] = useState<number>();
  const settlingFrame = useRef(0);
  const hoverPreview = useRef<{
    timer?: ReturnType<typeof setTimeout>;
    active?: boolean;
  }>({});
  const touchDrag = useRef<{
    pointerId: number;
    startX: number;
    dragging: boolean;
  } | null>(null);
  const suppressTap = useRef(false);
  useEffect(() => () => {
    cancelAnimationFrame(settlingFrame.current);
    clearTimeout(hoverPreview.current.timer);
  }, []);

  const halfInterval = Math.max(
    1,
    ...milestones.map((m) => m.evidence.length),
    Math.round(width / (13 * Math.max(1, milestones.length - 1))),
  );
  const interval = halfInterval * 2 + 1;
  const stops = milestones.map((milestone, index): ScrubberStop => {
    const center = index * interval;
    const firstTick = Math.max(0, center - halfInterval);
    const lastTick =
      milestones.length === 1 && milestone.evidence.length
        ? halfInterval
        : Math.min((milestones.length - 1) * interval, center + halfInterval);
    return { milestone, center, firstTick, count: lastTick - firstTick + 1 };
  });
  const changeTicks = useMemo(() => {
    const ticks = new Map<
      number,
      { milestone: Milestone; change: MilestoneEvidence }
    >();
    milestones.forEach((m, i) => {
      const start = i === 0 ? 0 : i * interval - halfInterval - 1;
      m.evidence.forEach((change, j) => {
        ticks.set(
          start +
            Math.round(
              ((j + 1) * (halfInterval + 1)) / (m.evidence.length + 1),
            ),
          { milestone: m, change },
        );
      });
    });
    return ticks;
  }, [milestones, interval, halfInterval]);
  function settleTick(from: number, to: number) {
    cancelAnimationFrame(settlingFrame.current);
    settlingFrame.current = 0;
    if (reduced || from === to) {
      setSettlingTick(undefined);
      return;
    }
    setSettlingTick(from);
    let start: number | undefined;
    function step(now: number) {
      start ??= now;
      const t = Math.min(1, (now - start) / 240);
      setSettlingTick(to + (from - to) * (1 - t) ** 3);
      settlingFrame.current = t < 1 ? requestAnimationFrame(step) : 0;
      if (t === 1) setSettlingTick(undefined);
    }
    settlingFrame.current = requestAnimationFrame(step);
  }
  function nearestRecord(tick: number, stop: ScrubberStop) {
    let nearest:
      { milestone: Milestone; change: MilestoneEvidence } | undefined;
    let distance = Infinity;
    for (const [at, record] of changeTicks) {
      if (tick === stop.center && record.milestone !== stop.milestone) continue;
      if (Math.abs(at - tick) < distance) {
        nearest = record;
        distance = Math.abs(at - tick);
      }
    }
    return nearest;
  }
  function pointerTick(
    stop: ScrubberStop,
    target: EventTarget | null,
    button: HTMLButtonElement,
    x: number,
  ) {
    const tick =
      target instanceof HTMLElement ? target.dataset.tick : undefined;
    if (tick !== undefined) return Number(tick);
    const bounds = button.getBoundingClientRect();
    const offset = Math.floor((stop.count * (x - bounds.left)) / bounds.width);
    return stop.firstTick + Math.min(stop.count - 1, Math.max(0, offset));
  }
  function clearHoverPreview() {
    clearTimeout(hoverPreview.current.timer);
    hoverPreview.current = {};
  }
  function publishPreview(preview: TimelinePreview) {
    cancelAnimationFrame(settlingFrame.current);
    settlingFrame.current = 0;
    setSettlingTick(undefined);
    onPreviewChange(preview);
  }
  function clearPreview() {
    clearHoverPreview();
    onPreviewChange(undefined);
  }
  function previewTick(tick: number, stop: ScrubberStop, hovering = false) {
    const record = nearestRecord(tick, stop);
    const preview = {
      milestone: (record?.milestone ?? stop.milestone).id,
      change: record?.change.id,
      tick,
    };
    if (!hovering) {
      clearHoverPreview();
      publishPreview(preview);
      return;
    }
    const hover = hoverPreview.current;
    if (hover.active) {
      publishPreview(preview);
      return;
    }
    clearTimeout(hover.timer);
    hover.timer = setTimeout(() => {
      hover.timer = undefined;
      hover.active = true;
      publishPreview(preview);
    }, hoverPreviewDelay);
  }
  function visitTick(tick: number, stop: ScrubberStop) {
    clearHoverPreview();
    const record = tick === stop.center ? undefined : nearestRecord(tick, stop);
    const owner = record?.milestone ?? stop.milestone;
    settleTick(tick, milestones.indexOf(owner) * interval);
    onVisit(owner.id, record?.change.id);
  }
  function touchPosition(track: HTMLOListElement, clientX: number) {
    const bounds = track.getBoundingClientRect();
    const x = Math.max(bounds.left, Math.min(clientX, bounds.right - 1));
    const target = track.ownerDocument.elementFromPoint(x, bounds.bottom - 1);
    const button = target?.closest<HTMLButtonElement>("button[data-waypoint]");
    if (!button || !track.contains(button)) return;
    const stop = stops.find(
      ({ milestone }) => milestone.id === button.dataset.waypoint,
    );
    if (stop) return { stop, tick: pointerTick(stop, target, button, x) };
  }
  function moveTouch(event: PointerEvent<HTMLOListElement>) {
    const drag = touchDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const track = event.currentTarget;
    if (!drag.dragging) {
      if (Math.abs(event.clientX - drag.startX) < 5) return;
      drag.dragging = true;
      suppressTap.current = true;
      track.setPointerCapture(event.pointerId);
    }
    const bounds = track.getBoundingClientRect();
    // Keep overflowed stops reachable when the finger reaches either end.
    const edge = 20;
    const scroll =
      Math.max(0, event.clientX - bounds.right + edge) -
      Math.max(0, bounds.left + edge - event.clientX);
    if (scroll && track.scrollWidth > track.clientWidth)
      track.scrollLeft += Math.max(-edge, Math.min(edge, scroll));
    const position = touchPosition(track, event.clientX);
    if (position) previewTick(position.tick, position.stop);
  }
  function finishTouch(event: PointerEvent<HTMLOListElement>, visit: boolean) {
    const drag = touchDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    touchDrag.current = null;
    if (!drag.dragging) return;
    const position = visit && touchPosition(event.currentTarget, event.clientX);
    if (position) visitTick(position.tick, position.stop);
    else clearPreview();
  }
  const previewIndex = milestones.findIndex((m) => m.id === preview?.id);
  const last = milestones.at(-1);
  const batchIndex = activeBatchIndex ?? 0;
  const isFirstBatch = !batches || batches.length <= 1 || batchIndex === 0;
  const isLastBatch =
    !batches || batches.length <= 1 || batchIndex === batches.length - 1;
  const endpoint =
    preview &&
    (isLastBatch && preview.id === last?.id
      ? "Latest update"
      : isFirstBatch && previewIndex === 0
        ? "Start"
        : undefined);
  const peakTick =
    settlingTick ?? scrubPreview?.tick ?? (previewIndex >= 0 ? previewIndex * interval : undefined);
  return (
    <nav
      className="timeline-scrubber"
      aria-label="Milestone timeline"
      data-scrubbing={Boolean(scrubPreview) || undefined}
      data-settling={settlingTick !== undefined || undefined}
      ref={rail}
      onPointerLeave={() => {
        if (touchDrag.current?.dragging) return;
        clearPreview();
      }}
    >
      {batches && batches.length > 1 && onSelectBatch && (
        <TimelineBatchNav
          batches={batches}
          activeBatchIndex={batchIndex}
          onSelectBatch={onSelectBatch}
        />
      )}
      <div className="timeline-scrub-caption" aria-hidden="true">
        {!destinationId && endpoint && (
          <span className="timeline-endpoint">{endpoint}</span>
        )}
        {!scrubPreview && (
          <span>{preview?.label ?? preview?.title ?? "Milestones"}</span>
        )}
        {!preview && last && (
          <span className="timeline-period">
            {timelineMonth(milestones[0].start)} – {timelineMonth(last.end)}
          </span>
        )}
        {preview && (
          <time dateTime={preview.start}>{timelineMonth(preview.start)}</time>
        )}
      </div>
      <ol
        onPointerDown={(event) => {
          if (!event.isPrimary) return;
          if (!hoverPreview.current.active) clearHoverPreview();
          suppressTap.current = false;
          if (event.pointerType === "touch") {
            touchDrag.current = {
              pointerId: event.pointerId,
              startX: event.clientX,
              dragging: false,
            };
          }
        }}
        onPointerMove={moveTouch}
        onPointerUp={(event) => finishTouch(event, true)}
        onPointerCancel={(event) => finishTouch(event, false)}
        onLostPointerCapture={(event) => {
          if (event.target === event.currentTarget) finishTouch(event, false);
        }}
        onClickCapture={(event) => {
          if (suppressTap.current && event.detail !== 0) {
            suppressTap.current = false;
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        {stops.map((stop, i) => {
          const { milestone: m, center, firstTick, count } = stop;
          return (
            <li key={m.id} style={{ flexGrow: count }}>
              <Button
                variant="text"
                size="small"
                data-waypoint={m.id}
                data-destination={m.id === destinationId || undefined}
                aria-current={m.id === selectedId ? "step" : undefined}
                aria-expanded={m.id === selectedId}
                aria-label={`${m.label ?? m.title}, ${timelineMonth(m.start)}${preview?.id === m.id && previewEvidence ? ", " + timelineDate(previewEvidence.date) + ", " + previewEvidence.summary : ""}`}
                onPointerMove={(event) => {
                  if (event.pointerType === "touch" || event.buttons !== 0) return;
                  const tick = pointerTick(
                    stop,
                    event.target,
                    event.currentTarget,
                    event.clientX,
                  );
                  previewTick(tick, stop, true);
                }}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible")) {
                    clearHoverPreview();
                    publishPreview({
                      milestone: m.id,
                      change: nearestRecord(center, stop)?.change.id,
                      tick: center,
                    });
                  }
                }}
                onBlur={clearPreview}
                onKeyDown={(e) => {
                  if (
                    m.evidence.length &&
                    (e.key === "ArrowDown" || e.key === "ArrowUp")
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    clearHoverPreview();
                    const current = m.evidence.findIndex(
                      (change) => change.id === scrubPreview?.change,
                    );
                    const dest =
                      current < 0
                        ? e.key === "ArrowDown"
                          ? 0
                          : m.evidence.length - 1
                        : Math.max(
                            0,
                            Math.min(
                              m.evidence.length - 1,
                              current + (e.key === "ArrowDown" ? 1 : -1),
                            ),
                          );
                    const change = m.evidence[dest];
                    publishPreview({
                      milestone: m.id,
                      change: change.id,
                      tick: Array.from(changeTicks).find(
                        ([, item]) => item.change === change,
                      )?.[0],
                    });
                    return;
                  }
                  if (
                    e.key === "ArrowLeft" &&
                    i === 0 &&
                    onCrossBatch &&
                    batches &&
                    batchIndex > 0
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    onCrossBatch("previous");
                    return;
                  }
                  if (
                    e.key === "ArrowRight" &&
                    i === milestones.length - 1 &&
                    onCrossBatch &&
                    batches &&
                    batchIndex < batches.length - 1
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    onCrossBatch("next");
                    return;
                  }
                  const keys = {
                    ArrowLeft: i - 1,
                    ArrowRight: i + 1,
                    Home: 0,
                    End: milestones.length - 1,
                  };
                  if (!Object.hasOwn(keys, e.key)) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const nextIndex = Math.max(
                    0,
                    Math.min(
                      milestones.length - 1,
                      keys[e.key as keyof typeof keys],
                    ),
                  );
                  const buttons =
                    rail.current?.querySelectorAll<HTMLButtonElement>(
                      "[data-waypoint]",
                    );
                  buttons?.[nextIndex]?.focus();
                }}
                onClick={(event) => {
                  const initialTick =
                    event.detail === 0
                      ? (scrubPreview?.milestone === m.id ? scrubPreview.tick ?? center : center)
                      : pointerTick(
                          stop,
                          event.target,
                          event.currentTarget,
                          event.clientX,
                        );
                  visitTick(initialTick, stop);
                }}
              >
                {Array.from({ length: count }, (_, tick) => {
                  const distance =
                    peakTick === undefined
                      ? Infinity
                      : Math.abs(firstTick + tick - peakTick);
                  return (
                    <span
                      key={tick}
                      aria-hidden="true"
                      className="timeline-tick"
                      data-tick={firstTick + tick}
                      data-change={changeTicks.get(firstTick + tick)?.change.id}
                      data-personal={
                        changeTicks.get(firstTick + tick)?.change
                          .personalContribution || undefined
                      }
                      data-stop={firstTick + tick === center || undefined}
                      data-peak={distance < 0.5 || undefined}
                      style={
                        {
                          "--tick-lift": Math.max(0, 1 - distance / 4) ** 1.35,
                        } as CSSProperties
                      }
                    />
                  );
                })}
              </Button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
