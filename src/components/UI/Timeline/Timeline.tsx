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
  stacked?: boolean;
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
  introductionTitle?: string;
  introduction?: string;
  endNote?: string;
  sources: readonly TimelineSource[];
  milestones: readonly Milestone[];
  presets?: TimelinePresets;
};

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
} from "react";
import { useFadingValue, useOverlayMotion } from "../../../hooks/useOverlayMotion";
import { useMilestones } from "../../../hooks/useMilestones";
import { Button } from "../Button/Button";
import { IconButton } from "../Button/variants/IconButton";
import { MilestoneViewer } from "./MilestoneViewer";
import { MilestoneChanges } from "./MilestoneChanges";
import { TimelineControls } from "./TimelineControls";
import { TimelineDialog } from "./TimelineDialog";
import { TimelinePanel } from "./TimelinePanel";
import { TimelineScrubber } from "./TimelineScrubber";
import "./Timeline.css";

import { useElementSize } from "../../../hooks/useElementSize";
import { usePreviewPopover } from "../../../hooks/usePreviewPopover";
import { useTouchSwipe } from "../../../hooks/useTouchSwipe";
import { SceneBoundary } from "./SceneBoundary";
import { Icon } from "../Icon/Icon";
import { assetUrl } from "../../../utils/assets";
import type { CSSProperties } from "react";
import { timelineAppearance } from "../../../utils/timeline";
const Viewport = lazy(() =>
  import("./RidgeViewport").then((m) => ({ default: m.RidgeViewport })),
);
const milestonePrompt = "Choose a milestone to see what changed.";

export function Timeline({
  title,
  projectLabel,
  introductionTitle,
  introduction,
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
  const help = usePreviewPopover();
  const { open: helpOpen, close: closeHelp } = help;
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
  const [changesFor, setChangesFor] = useState<string>();
  const previewChange = useCallback((milestone?: string, change?: string) => {
    setChangePreview(milestone && change ? { milestone, change } : undefined);
  }, []);
  const [mapHover, setMapHover] = useState<string>();
  const [hasExplored, setHasExplored] = useState(false);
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
  const sceneComponent = presets?.scenes[appearance.scene];
  const transition =
    "transitionId" in nav.position ? nav.position.transitionId : undefined;
  const inspecting = nav.position.phase === "inspecting";
  const showIntro = !hasExplored && nav.position.phase === "overview";
  const canPan =
    active &&
    visible &&
    !failed &&
    transition === undefined &&
    !sceneComponent;
  const canCancelTravel =
    "toId" in nav.position &&
    (!("fromId" in nav.position) || nav.position.fromId !== nav.position.toId);
  function visitMilestone(id: string, evidenceId?: string) {
    setChangesFor(undefined);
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
  const stage = useRef<HTMLDivElement>(null);
  const { width: stageWidth } = useElementSize(stage);
  // Match the container query that switches the panel under the map.
  const stacked = stageWidth < 680;
  const inspector = useRef<HTMLDivElement>(null);
  const detailBody = useRef<HTMLDivElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);
  const rail = useRef<HTMLElement>(null);
  const [railSize, setRailSize] = useState({ width: 0, height: 0 });
  const hasStops = ready && milestones.length > 0;
  useEffect(() => {
    if (!hasStops || !rail.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setRailSize({ width, height });
    });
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
  const changesCount = stacked ? (panel?.evidence.length ?? 0) : 0;
  const showScrollMore = !stacked && moreBelow;
  const showAdvance = milestones.length > 1 || changesCount > 0;
  const panelOpen = Boolean(selected && (stacked || !helpOpen));
  const previewingPanel = !stacked && panelOpen && Boolean(scrubPreview);
  const detailsMotion = useOverlayMotion(
    stacked ? "idle" : helpOpen ? "hide" : previewingPanel ? "fade-out" : panelOpen ? "enter" : "exit",
    "timeline.details",
  );
  const firstMilestone = milestones[0];
  const nextMilestone = milestones[index + 1];
  const nextTitle = nextMilestone?.label ?? nextMilestone?.title;
  const nextLabel = nextMilestone ? `Next · ${nextTitle}` : "Back to start";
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
    setChangesFor(undefined);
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
  const swipeMilestones = useTouchSwipe(
    hasStops && !helpOpen && !changesFor &&
      (nav.position.phase === "overview" || inspecting)
      ? (direction) => {
          const destination = direction === "previous"
            ? milestones[index - 1]
            : nextMilestone ?? (milestones.length > 1 ? firstMilestone : undefined);
          if (destination) visitMilestone(destination.id);
        }
      : undefined,
  );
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
  const last = milestones.at(-1);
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
        ref={stage}
        style={
          {
            "--timeline-scrubber-height": `${railSize.height}px`,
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
            {hasStops && (
              <TimelineControls
                help={help}
                stacked={stacked}
                width={stageWidth}
                canPan={canPan}
                canCancelTravel={canCancelTravel}
                inspecting={inspecting}
                hasPanel={Boolean(panel)}
                hasSelection={Boolean(selected)}
                hasEvidence={milestones.some((milestone) => milestone.evidence.length > 0)}
                hasMultipleMilestones={milestones.length > 1}
                viewAdjusted={viewAdjusted}
                onRecenter={() => {
                  closeHelp();
                  setResetRequest((value) => value + 1);
                }}
              />
            )}
            {heading.displayed !== undefined && (
              <h2 {...heading.props} className={headingMilestone ? "timeline-milestone-title" : undefined}>
                {headingMilestone?.label ?? headingMilestone?.title ?? title}
              </h2>
            )}
            {summary.displayed && <p className="timeline-preview-subhead" {...summary.props}>{summary.displayed}</p>}
            {!subhead && showIntro && !hasScrubbed && hasStops && visible && (
              <p className="timeline-intro">{milestonePrompt}</p>
            )}
          </header>
          {ready && visible && !failed && milestones.length > 0 && (
            <div
              className="timeline-canvas"
              data-touch-swipe={!sceneComponent || undefined}
              {...(!sceneComponent ? swipeMilestones : undefined)}
            >
              <SceneBoundary onFailure={() => setFailed(true)}>
                <Suspense fallback={null}>
                  <Viewport
                    Scene={sceneComponent}
                    Marker={presets?.markers[appearance.marker]}
                    milestones={milestones}
                    stacked={stacked}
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
          {hasStops && (
            <TimelineScrubber
              rail={rail}
              width={railSize.width}
              milestones={milestones}
              selectedId={id}
              destinationId={destination?.id}
              preview={preview}
              previewEvidence={previewEvidence}
              scrubPreview={scrubPreview}
              reduced={reduced}
              onClearPreview={() => setScrubPreview(undefined)}
              onHover={setHoveredStop}
              onFocus={setFocusedMilestoneId}
              onPreview={scrub}
              onVisit={visitMilestone}
            />
          )}
        </div>
        {firstMilestone && (
          <TimelinePanel
            variant={panel ? "details" : "welcome"}
            {...(panel ? detailsMotion : undefined)}
            data-scrubbing={panel && previewingPanel ? true : undefined}
            ref={panel ? inspector : undefined}
            data-state={panel ? (panelOpen ? "open" : "closed") : undefined}
            aria-hidden={panel ? !panelOpen || previewingPanel : undefined}
            inert={panel ? !panelOpen || previewingPanel : undefined}
            tabIndex={panel ? -1 : undefined}
            aria-label={panel?.title ?? "Project introduction"}
            bodyProps={
              panel
                ? {
                    ...swipeMilestones,
                    ref: detailBody,
                    tabIndex: 0,
                    role: "group",
                    "aria-label": "Milestone details",
                    inert: movingBetweenStops,
                    "aria-busy": movingBetweenStops,
                  }
                : swipeMilestones
            }
            onDismiss={panel ? close : undefined}
            actions={
              panel ? (
                (showAdvance || showScrollMore) && (
                  <>
                    {showScrollMore && (
                      <Button
                        variant="text"
                        size="small"
                        className="timeline-scroll-more"
                        disabled={returning || movingBetweenStops}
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
                    {showAdvance && (
                      <div className="timeline-advance timeline-advance-group">
                        {changesCount > 0 && (
                          <IconButton
                            className="timeline-show-changes"
                            variant="secondary"
                            label={`View ${changesCount} ${changesCount === 1 ? "change" : "changes"}`}
                            tooltip={false}
                            aria-haspopup="dialog"
                            aria-expanded={changesFor === panel.id}
                            disabled={returning || movingBetweenStops}
                            onClick={(event) => {
                              event.currentTarget.focus({ preventScroll: true });
                              setChangesFor(panel.id);
                            }}
                          >
                            <Icon type="map-layers" size={16} />
                          </IconButton>
                        )}
                        {milestones.length > 1 && (
                          <Button
                            variant="secondary"
                            aria-label={stacked && nextMilestone ? nextLabel : undefined}
                            disabled={returning || movingBetweenStops}
                            onClick={() =>
                              visitMilestone((nextMilestone ?? firstMilestone).id)
                            }
                          >
                            {stacked && nextMilestone ? nextTitle : nextLabel}
                            <Icon
                              type={nextMilestone ? "expand" : "reset"}
                              size={14}
                            />
                          </Button>
                        )}
                      </div>
                    )}
                  </>
                )
              ) : (
                <Button
                  className="timeline-advance"
                  variant="secondary"
                  disabled={destination !== undefined}
                  onClick={() => visitMilestone(firstMilestone.id)}
                >
                  Explore the project
                  <Icon type="expand" size={14} />
                </Button>
              )
            }
          >
            {panel ? (
              <MilestoneViewer
                key={panel.id}
                milestone={panel}
                selectedEvidenceId={chosenId}
                endNote={panel.id === last?.id ? endNote : undefined}
                showChanges={!stacked}
                sources={sources}
                onHighlightEvidence={
                  active && visible && !failed ? highlightEvidence : undefined
                }
              />
            ) : (
              <>
                <h3>{introductionTitle ?? "Follow the milestones"}</h3>
                <p>{introduction ?? milestonePrompt}</p>
              </>
            )}
          </TimelinePanel>
        )}
      </div>
      {stacked && selected && selected.evidence.length > 0 && (
        <TimelineDialog
          title={`${selected.label ?? selected.title} changes`}
          width={stageWidth}
          state={{
            open: changesFor === selected.id,
            onOpenChange: (open) => setChangesFor(open ? selected.id : undefined),
          }}
        >
          <MilestoneChanges
            milestone={selected}
            sources={sources}
            selectedEvidenceId={chosenId}
            onHighlightEvidence={
              active && visible && !failed ? highlightEvidence : undefined
            }
          />
        </TimelineDialog>
      )}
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
