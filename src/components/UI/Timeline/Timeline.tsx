import { useClientReady } from "../../../hooks/useClientReady";
import type { ComponentType } from "react";

/** Public labels only. Private clone paths and review ledgers stay with the author. */
export type TimelineSource = { id: string; label: string };

export type MilestoneEvidence = {
  id: string;
  sourceId: string;
  date: string; // ISO calendar date
  summary: string;
  personalContribution?: boolean;
};

export type Milestone = {
  id: string;
  title: string;
  label?: string; // Short waypoint title for the map.
  start: string; // YYYY-MM, inclusive
  end: string;
  outcome: string;
  contribution?: {
    statement: string;
    support: string; // May describe contributor attestation independently of commits.
  };
  evidence: readonly MilestoneEvidence[];
};

/** During travel the inspector continues to show fromId until the matching arrival. */
export type TimelinePosition =
  | { phase: "overview" }
  | { phase: "returning"; transitionId: number }
  | { phase: "inspecting"; milestoneId: string }
  | { phase: "focusing"; toId: string; transitionId: number }
  | {
      phase: "travelling" | "relocating";
      fromId: string;
      toId: string;
      transitionId: number;
    };

export type MilestoneNavigation = {
  position: TimelinePosition;
  select: (milestoneId: string) => void;
  next: () => void;
  close: () => void;
  cancelTransition: () => void;
  arrive: (transitionId: number) => void;
};

export type TimelineMarkerProps = {
  milestone: Milestone;
  reducedMotion?: boolean;
  focused: boolean;
  hovered?: boolean;
  overview?: boolean;
  startCue?: boolean;
  selected: boolean;
  colors?: { idle: string; active: string; edge: string; hover?: string };
};

export type TimelineSceneProps = {
  milestones: readonly Milestone[];
  showIntro?: boolean;
  position: TimelinePosition;
  reducedMotion: boolean;
  Marker: ComponentType<TimelineMarkerProps>;
  focusedMilestoneId?: string;
  onHoverMilestone?: (id?: string) => void;
  activeEvidenceId?: string;
  activeEvidenceMilestoneId?: string;
  onPreviewChange?: (milestoneId?: string, evidenceId?: string) => void;
  resetRequest?: number;
  onViewAdjustedChange?: (adjusted: boolean) => void;
  onSelect: (milestoneId: string, evidenceId?: string) => void;
  onArrive: MilestoneNavigation["arrive"];
};

export type TimelinePresets = {
  scenes: Readonly<Record<string, ComponentType<TimelineSceneProps>>>;
  markers: Readonly<Record<string, ComponentType<TimelineMarkerProps>>>;
};

export type TimelineAppearance = { scene?: string; marker?: string };

export type TimelineProps = TimelineAppearance & {
  title: string;
  projectLabel?: string;
  endNote?: string;
  sources: readonly TimelineSource[];
  milestones: readonly Milestone[];
  presets?: TimelinePresets;
};

import {
  useCallback,
  useMemo,
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
} from "react";
import { useFadingValue, useOverlayMotion } from "../../../hooks/useOverlayMotion";
import { useMilestones } from "../../../hooks/useMilestones";
import { Button } from "../Button/Button";
import { MilestoneViewer } from "./MilestoneViewer";
import "./Timeline.css";

import * as Popover from "@radix-ui/react-popover";
import { usePreviewPopover } from "../../../hooks/usePreviewPopover";
import { SceneBoundary } from "./SceneBoundary";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../Button/variants/IconButton";
import { assetUrl } from "../../../utils/assets";
import type { CSSProperties } from "react";
import {
  timelineDate,
  timelineMonth,
  timelineAppearance,
} from "../../../utils/timeline";
const Viewport = lazy(() =>
  import("./RidgeViewport").then((m) => ({ default: m.RidgeViewport })),
);
export function Timeline({
  title,
  projectLabel,
  endNote,
  milestones,
  sources,
  presets,
  scene,
  marker,
}: TimelineProps) {
  const [active, setActive] = useState(false),
    [failed, setFailed] = useState(false),
    [visible, setVisible] = useState(false),
    [reduced, setReduced] = useState(false);
  const [focusedMilestoneId, setFocusedMilestoneId] = useState<string>();
  const [hoveredStop, setHoveredStop] = useState<string>();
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
  } = usePreviewPopover();
  const [resetRequest, setResetRequest] = useState(0);
  const [viewAdjusted, setViewAdjusted] = useState(false);
  const [changePreview, setChangePreview] = useState<{
    milestone: string;
    change: string;
  }>();
  const [scrubPreview, setScrubPreview] = useState<{
    milestone: string;
    change?: string;
  }>();
  const [hasScrubbed, setHasScrubbed] = useState(false);
  const [chosenChange, setChosenChange] = useState<typeof changePreview>();
  const previewChange = useCallback((milestone?: string, change?: string) => {
    setChangePreview(milestone && change ? { milestone, change } : undefined);
  }, []);
  const [mapHover, setMapHover] = useState<string>();
  const [hasExplored, setHasExplored] = useState(false);
  const [hoveredTick, setHoveredTick] = useState<number>();
  const settlingFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(settlingFrame.current), []);
  const [highlight, setHighlight] = useState<{
    milestone: string;
    evidence?: string;
  }>();
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    if (root.current) observer.observe(root.current);
    return () => {
      observer.disconnect();
      mq.removeEventListener("change", sync);
    };
  }, []);
  const nav = useMilestones(
    milestones,
    active && visible && !failed && !reduced,
  );
  const appearance = timelineAppearance({ scene, marker });
  const transition =
    "transitionId" in nav.position ? nav.position.transitionId : undefined;
  const inspecting = nav.position.phase === "inspecting";
  const showIntro = !hasExplored && nav.position.phase === "overview";
  const canPan =
    active &&
    visible &&
    !failed &&
    transition === undefined &&
    !presets?.scenes[appearance.scene];
  const canCancelTravel =
    "toId" in nav.position &&
    (!("fromId" in nav.position) || nav.position.fromId !== nav.position.toId);
  function visitMilestone(id: string, evidenceId?: string) {
    previewChange();
    setScrubPreview(undefined);
    setChosenChange(
      evidenceId ? { milestone: id, change: evidenceId } : undefined,
    );
    origin.current = id;
    setHasExplored(true);
    closeHelp();
    nav.select(id);
  }
  useEffect(() => {
    if (transition !== undefined && (failed || !visible || reduced))
      nav.arrive(transition);
  }, [transition, failed, visible, reduced, nav]);

  const ready = useClientReady();
  const origin = useRef<string | undefined>(undefined);
  const inspector = useRef<HTMLDivElement>(null);
  const detailBody = useRef<HTMLDivElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);
  const rail = useRef<HTMLElement>(null);
  const [railWidth, setRailWidth] = useState(0);
  const hasStops = ready && milestones.length > 0;
  useEffect(() => {
    if (!hasStops || !rail.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setRailWidth(entry.contentRect.width),
    );
    observer.observe(rail.current);
    return () => observer.disconnect();
  }, [hasStops]);
  const id =
    nav.position.phase === "inspecting"
      ? nav.position.milestoneId
      : "fromId" in nav.position
        ? nav.position.fromId
        : undefined;
  const highlightEvidence = useCallback(
    (evidence?: string) => {
      if (id) setHighlight({ milestone: id, evidence });
    },
    [id],
  );
  const index = milestones.findIndex((m) => m.id === id);
  const selected = milestones[index];
  const [closingMilestone, setClosingMilestone] = useState<Milestone>();
  const returning = nav.position.phase === "returning";
  const panel = selected ?? (returning ? closingMilestone : undefined);
  const panelOpen = Boolean(selected && !helpOpen);
  const previewingPanel = panelOpen && Boolean(scrubPreview);
  const detailsMotion = useOverlayMotion(
    helpOpen ? "hide" : previewingPanel ? "fade-out" : panelOpen ? "enter" : "exit",
    "timeline.details",
  );
  const controlsMotion = useOverlayMotion(
    helpOpen ? "enter" : selected ? "hide" : "exit",
    "timeline.controls",
  );
  const nextMilestone = milestones[index + 1];
  useEffect(() => {
    const body = detailBody.current;
    if (!body || !id) return;
    body.scrollTop = 0;
    const measure = () =>
      setMoreBelow(body.scrollHeight - body.clientHeight - body.scrollTop > 1);
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    if (body.firstElementChild) observer.observe(body.firstElementChild);
    body.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      body.removeEventListener("scroll", measure);
    };
  }, [id]);
  useEffect(() => {
    if (!id) return;
    inspector.current?.focus({ preventScroll: true });
    const track = rail.current?.querySelector("ol");
    const stop = track?.querySelector<HTMLElement>('[aria-current="step"]');
    if (stop && track) {
      const gap =
        stop.getBoundingClientRect().left - track.getBoundingClientRect().left;
      if (gap < 0) track.scrollLeft += gap;
      else if (gap + stop.offsetWidth > track.clientWidth)
        track.scrollLeft += gap + stop.offsetWidth - track.clientWidth;
    }
  }, [id]);
  const chosenId =
    chosenChange?.milestone === id ? chosenChange?.change : undefined;
  useEffect(() => {
    const body = detailBody.current;
    if (!chosenId || !body || !inspecting) return;
    const row = Array.from(
      body.querySelectorAll<HTMLElement>("[data-evidence-id]"),
    ).find((el) => el.dataset.evidenceId === chosenId);
    if (row) {
      const bounds = body.getBoundingClientRect();
      const rect = row.getBoundingClientRect();
      if (rect.top < bounds.top) body.scrollTop += rect.top - bounds.top;
      else if (rect.bottom > bounds.bottom)
        body.scrollTop += rect.bottom - bounds.bottom;
    }
  }, [chosenId, inspecting]);
  function close() {
    previewChange();
    setScrubPreview(undefined);
    setChosenChange(undefined);
    setHighlight(undefined);
    setClosingMilestone(selected);
    if (id) origin.current = id;
    nav.close();
  }
  useEffect(() => {
    if (nav.position.phase === "overview" && origin.current) {
      const button = Array.from(
        rail.current?.querySelectorAll<HTMLButtonElement>("[data-waypoint]") ??
          [],
      ).find((button) => button.dataset.waypoint === origin.current);
      button?.focus({ preventScroll: true });
      setScrubPreview(undefined);
      origin.current = undefined;
    }
  }, [nav.position.phase]);
  const destinationId = "toId" in nav.position ? nav.position.toId : undefined;
  const destination = milestones.find((m) => m.id === destinationId);
  const movingBetweenStops =
    !reduced &&
    Boolean(
      destination &&
      (nav.position.phase === "travelling" ||
        nav.position.phase === "relocating"),
    );
  const preview =
    milestones.find(
      (m) =>
        m.id ===
        (scrubPreview?.milestone ??
          changePreview?.milestone ??
          mapHover ??
          hoveredStop ??
          focusedMilestoneId),
    ) ??
    destination ??
    selected;
  const previewItem = scrubPreview ?? changePreview;
  const previewEvidence = preview?.evidence.find(
    (change) => change.id === previewItem?.change,
  );
  const subhead =
    previewEvidence?.summary ?? (scrubPreview ? preview?.outcome : undefined);
  // null identifies the overview, undefined removes the heading in detail view.
  const heading = useFadingValue(scrubPreview?.milestone ?? (selected ? undefined : null), "timeline.title", reduced);
  const headingMilestone = milestones.find((milestone) => milestone.id === heading.displayed);
  const summary = useFadingValue(subhead, "timeline.subhead", reduced);
  function scrub(milestone: Milestone, change?: MilestoneEvidence) {
    setHasScrubbed(true);
    setScrubPreview({ milestone: milestone.id, change: change?.id });
  }
  const halfInterval = Math.max(
    1,
    ...milestones.map((m) => m.evidence.length),
    Math.round(railWidth / (13 * Math.max(1, milestones.length - 1))),
  );
  const interval = halfInterval * 2 + 1;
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
      setHoveredTick(undefined);
      return;
    }
    let start: number | undefined;
    function step(now: number) {
      start ??= now;
      const t = Math.min(1, (now - start) / 240);
      setHoveredTick(to + (from - to) * (1 - t) ** 3);
      settlingFrame.current = t < 1 ? requestAnimationFrame(step) : 0;
      if (t === 1) setHoveredTick(undefined);
    }
    settlingFrame.current = requestAnimationFrame(step);
  }
  const previewIndex = milestones.findIndex((m) => m.id === preview?.id);
  const last = milestones.at(-1);
  const endpoint =
    preview &&
    (preview.id === last?.id
      ? "Latest update"
      : previewIndex === 0
        ? "Start"
        : undefined);
  const peakTick =
    hoveredTick ?? (previewIndex >= 0 ? previewIndex * interval : undefined);
  const scrubber = ready && milestones.length > 0 && (
    <nav
      className="timeline-scrubber"
      aria-label="Milestone timeline"
      ref={rail}
      onPointerLeave={() => {
        setScrubPreview(undefined);
        setHoveredStop(undefined);
        if (!settlingFrame.current) setHoveredTick(undefined);
      }}
    >
      <div className="timeline-scrub-caption" aria-hidden="true">
        {!destination && endpoint && (
          <span className="timeline-endpoint">{endpoint}</span>
        )}
        {!scrubPreview && <span>{preview?.label ?? preview?.title ?? "Milestones"}</span>}
        {!preview && last && (
          <span className="timeline-period">
            {timelineMonth(milestones[0].start)} – {timelineMonth(last.end)}
          </span>
        )}
        {preview && (
          <time dateTime={preview.start}>{timelineMonth(preview.start)}</time>
        )}
      </div>
      <ol>
        {milestones.map((m, i) => {
          const firstTick = Math.max(0, i * interval - halfInterval);
          const lastTick =
            milestones.length === 1
              ? m.evidence.length
                ? halfInterval
                : 0
              : Math.min(
                  (milestones.length - 1) * interval,
                  i * interval + halfInterval,
                );
          const count = lastTick - firstTick + 1;
          function nearestRecord(tick: number) {
            let nearest:
              { milestone: Milestone; change: MilestoneEvidence } | undefined;
            let distance = Infinity;
            for (const [at, record] of changeTicks) {
              if (tick === i * interval && record.milestone !== m) continue;
              if (Math.abs(at - tick) < distance) {
                nearest = record;
                distance = Math.abs(at - tick);
              }
            }
            return nearest;
          }
          function pointerTick(event: React.MouseEvent<HTMLButtonElement>) {
            const tick =
              event.target instanceof HTMLElement
                ? event.target.dataset.tick
                : undefined;
            if (tick !== undefined) return Number(tick);
            const bounds = event.currentTarget.getBoundingClientRect();
            return (
              firstTick +
              Math.min(
                count - 1,
                Math.max(
                  0,
                  Math.floor(
                    (count * (event.clientX - bounds.left)) / bounds.width,
                  ),
                ),
              )
            );
          }
          return (
            <li key={m.id} style={{ flexGrow: count }}>
              <Button
                variant="text"
                size="small"
                data-waypoint={m.id}
                data-destination={m.id === destinationId || undefined}
                aria-current={m.id === id ? "step" : undefined}
                aria-expanded={m.id === id}
                aria-label={`${m.label ?? m.title}, ${timelineMonth(m.start)}${preview?.id === m.id && previewEvidence ? ", " + timelineDate(previewEvidence.date) + ", " + previewEvidence.summary : ""}`}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "touch") setHoveredStop(m.id);
                }}
                onPointerMove={(event) => {
                  if (event.pointerType === "touch") return;
                  cancelAnimationFrame(settlingFrame.current);
                  settlingFrame.current = 0;
                  const tick = pointerTick(event);
                  setHoveredTick(tick);
                  const record = nearestRecord(tick);
                  scrub(record?.milestone ?? m, record?.change);
                }}
                onFocus={(event) => {
                  setFocusedMilestoneId(m.id);
                  if (event.currentTarget.matches(":focus-visible"))
                    scrub(m, nearestRecord(i * interval)?.change);
                }}
                onBlur={() => {
                  setFocusedMilestoneId(undefined);
                  setScrubPreview(undefined);
                }}
                onKeyDown={(e) => {
                  if (
                    m.evidence.length &&
                    (e.key === "ArrowDown" || e.key === "ArrowUp")
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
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
                    setHoveredTick(
                      Array.from(changeTicks).find(
                        ([, item]) => item.change === change,
                      )?.[0],
                    );
                    scrub(m, change);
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
                  cancelAnimationFrame(settlingFrame.current);
                  settlingFrame.current = 0;
                  setHoveredStop(undefined);
                  setHoveredTick(undefined);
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
                  const targetTick = i * interval;
                  const initialTick =
                    event.detail === 0
                      ? (hoveredTick ?? targetTick)
                      : pointerTick(event);
                  const record =
                    initialTick === targetTick
                      ? undefined
                      : nearestRecord(initialTick);
                  const owner = record?.milestone ?? m;
                  settleTick(initialTick, milestones.indexOf(owner) * interval);
                  visitMilestone(owner.id, record?.change.id);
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
                      data-stop={firstTick + tick === i * interval || undefined}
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
  return (
    <section
      ref={root}
      data-phase={nav.position.phase}
      className="timeline-reader"
      aria-label={title}
      onKeyDown={(e) => {
        if (!e.currentTarget.contains(e.target as Node)) return;
        if (e.key === "Escape" && canCancelTravel) {
          e.preventDefault();
          nav.cancelTransition();
          return;
        }
        if (!inspecting || !selected) return;
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
        if (e.key === "ArrowRight") {
          e.preventDefault();
          if (nextMilestone) visitMilestone(nextMilestone.id);
        }
      }}
    >
      <div
        className="timeline-stage"
        style={
          {
            "--timeline-panorama":
              ready && appearance.scene === "ridge"
                ? `url("${new URL(assetUrl("assets/shared/timeline/alpine-horizon.jpg"), document.baseURI).href}")`
                : "none",
          } as CSSProperties
        }
      >
        <div className="timeline-map">
          <header className="timeline-heading">
            {selected ? (
              <Button
                variant="text"
                size="small"
                onClick={close}
                className="timeline-overview-button"
                aria-label="Return to project history"
                title="Return to project history"
              >
                <Icon type="collapse" size={12} />
                <Icon type="map-layers" size={15} />
                {projectLabel
                  ? `${projectLabel} / Project history`
                  : "Project history"}
              </Button>
            ) : (
              projectLabel && <span>{projectLabel} / Project history</span>
            )}
            {ready && milestones.length > 0 && (
              <div className="timeline-hud-actions">
                {canPan && viewAdjusted && (
                  <IconButton
                    label="Recenter view"
                    tooltip={panel || helpOpen ? false : undefined}
                    variant="text"
                    size="small"
                    className="timeline-help-button"
                    tooltipTrackingKey="timeline.recenter"
                    tooltipClassName="timeline-hud-tooltip timeline-surface"
                    onClick={() => {
                      closeHelp();
                      setResetRequest((value) => value + 1);
                    }}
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
                        {canPan && (
                          <>
                            <dt className="timeline-mouse-gesture">Drag</dt>
                            <dd className="timeline-mouse-gesture">
                              Pan the map
                            </dd>
                            {inspecting && (
                              <>
                                <dt className="timeline-mouse-gesture">
                                  Ctrl + drag
                                </dt>
                                <dd className="timeline-mouse-gesture">
                                  Orbit this marker
                                </dd>
                              </>
                            )}
                          </>
                        )}
                        {milestones.some((m) => m.evidence.length) && (
                          <>
                            <dt>↑ ↓</dt>
                            <dd>Preview changes at a focused stop</dd>
                          </>
                        )}
                        {milestones.length > 1 && (
                          <>
                            <dt>Hover / ← →</dt>
                            <dd>Preview a stop on the timeline</dd>
                          </>
                        )}
                        {(!inspecting || milestones.length > 1) && (
                          <>
                            <dt>Click / tap / Enter</dt>
                            <dd>Visit a milestone</dd>
                          </>
                        )}
                        {(inspecting || canCancelTravel) && (
                          <>
                            <dt>Esc</dt>
                            <dd>
                              {inspecting
                                ? "Close milestone details"
                                : "Cancel travel"}
                            </dd>
                          </>
                        )}
                      </dl>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </div>
            )}
            {heading.displayed !== undefined && (
              <h2 {...heading.props} className={headingMilestone ? "timeline-milestone-title" : undefined}>
                {headingMilestone?.label ?? headingMilestone?.title ?? title}
              </h2>
            )}
            {summary.displayed && <p className="timeline-preview-subhead" {...summary.props}>{summary.displayed}</p>}
            {!subhead && showIntro && !hasScrubbed && hasStops && visible && (
              <p className="timeline-intro">
                Choose a milestone to see what changed.
              </p>
            )}
          </header>
          {ready && visible && !failed && milestones.length > 0 && (
            <div className="timeline-canvas">
              <SceneBoundary onFailure={() => setFailed(true)}>
                <Suspense fallback={null}>
                  <Viewport
                    Scene={presets?.scenes[appearance.scene]}
                    Marker={presets?.markers[appearance.marker]}
                    milestones={milestones}
                    showIntro={showIntro}
                    focusedMilestoneId={hoveredStop ?? focusedMilestoneId}
                    onHoverMilestone={setMapHover}
                    resetRequest={resetRequest}
                    onViewAdjustedChange={setViewAdjusted}
                    onPreviewChange={previewChange}
                    activeEvidenceMilestoneId={previewItem?.milestone ?? id}
                    activeEvidenceId={
                      previewItem?.change ??
                      (highlight?.milestone === id
                        ? highlight?.evidence
                        : undefined) ??
                      chosenId
                    }
                    position={nav.position}
                    reducedMotion={reduced}
                    onArrive={nav.arrive}
                    onSelect={(id, evidenceId) => {
                      const b = Array.from(
                        root.current?.querySelectorAll<HTMLButtonElement>(
                          "button[data-waypoint]",
                        ) ?? [],
                      ).find((el) => el.dataset.waypoint === id);
                      b?.focus({ preventScroll: true });
                      visitMilestone(id, evidenceId);
                    }}
                    onReady={() => setActive(true)}
                    onFailure={() => setFailed(true)}
                  />
                </Suspense>
              </SceneBoundary>
            </div>
          )}
          {scrubber}
        </div>
        {panel && (
          <div
            className="timeline-inspector timeline-surface"
            {...detailsMotion}
            data-scrubbing={previewingPanel || undefined}
            ref={inspector}
            data-state={panelOpen ? "open" : "closed"}
            aria-hidden={!panelOpen || previewingPanel}
            inert={!panelOpen || previewingPanel}
            tabIndex={-1}
            role="region"
            aria-label={panel.title}
          >
            <div
              className="timeline-detail-content"
              ref={detailBody}
              tabIndex={0}
              role="group"
              aria-label="Milestone details"
              inert={movingBetweenStops}
              aria-busy={movingBetweenStops}
            >
              <MilestoneViewer
                key={panel.id}
                milestone={panel}
                selectedEvidenceId={chosenId}
                endNote={panel.id === last?.id ? endNote : undefined}
                sources={sources}
                onHighlightEvidence={
                  active && visible && !failed ? highlightEvidence : undefined
                }
              />
            </div>
            <IconButton
              className="timeline-dismiss"
              size="small"
              label="Close details"
              tooltip={false}
              onClick={close}
            >
              <Icon type="close" size={16} />
            </IconButton>
            {(milestones.length > 1 || moreBelow) && (
              <footer className="timeline-footer">
                <nav
                  className="timeline-forward"
                  aria-label="Milestone controls"
                >
                  {moreBelow && (
                    <Button
                      variant="text"
                      size="small"
                      className="timeline-scroll-more"
                      disabled={movingBetweenStops}
                      onClick={() => {
                        const body = detailBody.current;
                        if (body) {
                          body.focus({ preventScroll: true });
                          body.scrollBy({ top: body.clientHeight * 0.8 });
                        }
                      }}
                    >
                      <Icon type="down" size={14} /> Scroll for more
                    </Button>
                  )}
                  {milestones.length > 1 && (
                    <Button
                      variant="secondary"
                      disabled={movingBetweenStops}
                      onClick={() =>
                        visitMilestone((nextMilestone ?? milestones[0]).id)
                      }
                    >
                      {nextMilestone
                        ? `Next · ${nextMilestone.label ?? nextMilestone.title}`
                        : "Back to start"}
                      <Icon
                        type={nextMilestone ? "expand" : "reset"}
                        size={14}
                      />
                    </Button>
                  )}
                </nav>
              </footer>
            )}
          </div>
        )}
      </div>
      {milestones.length === 0 ? (
        <p>No milestones yet.</p>
      ) : (
        !ready && (
          <ol>
            {milestones.map((m) => (
              <li key={m.id}>
                <MilestoneViewer
                  milestone={m}
                  sources={sources}
                  endNote={m.id === last?.id ? endNote : undefined}
                />
              </li>
            ))}
          </ol>
        )
      )}
    </section>
  );
}
