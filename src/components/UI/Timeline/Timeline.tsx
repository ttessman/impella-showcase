import { useClientReady } from "../../../hooks/useClientReady";
import type { ComponentType } from "react";

/** Public labels only. Private clone paths and review ledgers stay with the author. */
export type TimelineSource = { id: string; label: string };

export type MilestoneEvidence = {
  id: string;
  sourceId: string;
  date: string; // ISO calendar date
  summary: string;
  commitUrl?: string; // Public URL for the specific change.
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
  desktopChanges?: "flip" | "peek";
};

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  lazy,
  Suspense,
} from "react";
import { flushSync } from "react-dom";
import { useFadingValue, useOverlayMotion } from "../../../hooks/useOverlayMotion";
import { useMilestones } from "../../../hooks/useMilestones";
import { Button } from "../Button/Button";
import { MilestoneViewer } from "./MilestoneViewer";
import { TimelineChangesControl } from "./TimelineChangesControl";
import { TimelineControls } from "./TimelineControls";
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
  desktopChanges = "flip",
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
  // Match the container queries for stacked and compact desktop panels.
  const stacked = stageWidth < 680;
  const inlineChanges = !stacked && (desktopChanges === "flip" || stageWidth < 1160);
  const inspector = useRef<HTMLDivElement>(null);
  const detailBody = useRef<HTMLDivElement>(null);
  const detailBodyId = useId();
  const changesTrigger = useRef<HTMLButtonElement>(null);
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
  const hasChanges = Boolean(panel?.evidence.length);
  const changesOpen = Boolean(selected && changesFor === selected.id);
  const requestedFace = inlineChanges && changesOpen ? selected?.id : undefined;
  const visibleFace = useRef<string | undefined>(undefined);
  const [flippedFor, setFlippedFor] = useState<string>();
  const showingChanges = inlineChanges && inspecting && Boolean(
    selected && (reduced ? requestedFace : flippedFor) === selected.id,
  );
  const changesPeek = !stacked && !inlineChanges && changesOpen && !helpOpen;
  if (helpOpen && changesOpen && !stacked && !inlineChanges) {
    setChangesFor(undefined);
    setHighlight(undefined);
  }
  const onChangeHighlight = active && visible && !failed ? highlightEvidence : undefined;
  useEffect(() => {
    if (visibleFace.current === requestedFace) return;
    const panel = inspector.current;
    const showFace = () => {
      visibleFace.current = requestedFace;
      setFlippedFor(requestedFace);
    };
    if (!panel || reduced || !inlineChanges || !inspecting) {
      showFace();
      return;
    }
    const direction = requestedFace ? 1 : -1;
    const edge = (angle: number) => `perspective(1100px) rotateY(${angle}deg)`;
    const outgoing = panel.animate(
      [{ transform: edge(0) }, { transform: edge(-90 * direction) }],
      { duration: 140, easing: "ease-in", fill: "forwards" },
    );
    let incoming: Animation | undefined;
    outgoing.onfinish = () => {
      // The edge hides the content change, including the footer controls.
      flushSync(showFace);
      incoming = panel.animate(
        [{ transform: edge(90 * direction) }, { transform: edge(0) }],
        { duration: 170, easing: "ease-out" },
      );
      outgoing.cancel();
    };
    return () => {
      outgoing.cancel();
      incoming?.cancel();
    };
  }, [requestedFace, reduced, inlineChanges, inspecting]);
  useEffect(() => {
    if (!showingChanges || !detailBody.current) return;
    detailBody.current.scrollTop = 0;
    detailBody.current.focus({ preventScroll: true });
  }, [showingChanges]);
  const showAdvance = milestones.length > 1 || hasChanges;
  const hideForHelp = !stacked && helpOpen;
  const panelOpen = Boolean(selected && (stacked || !hideForHelp));
  const previewingPanel = !stacked && panelOpen && !changesOpen && Boolean(scrubPreview);
  const detailsMotion = useOverlayMotion(
    stacked ? "idle" : hideForHelp ? "hide" : previewingPanel ? "fade-out" : panelOpen ? "enter" : "exit",
    "timeline.details",
  );
  const firstMilestone = milestones[0];
  const nextMilestone = milestones[index + 1];
  const nextTitle = nextMilestone?.label ?? nextMilestone?.title;
  const nextLabel = nextMilestone ? `Next · ${nextTitle}` : "Back to start";
  useEffect(() => {
    if (!id) return;
    if (detailBody.current) detailBody.current.scrollTop = 0;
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
        if (helpOpen) return;
        if (e.key === "Escape" && canCancelTravel) {
          e.preventDefault();
          nav.cancelTransition();
          return;
        }
        if (!inspecting || !selected) return;
        if (e.key === "Escape") {
          e.preventDefault();
          if (inlineChanges && changesOpen) {
            setChangesFor(undefined);
            setHighlight(undefined);
            changesTrigger.current?.focus({ preventScroll: true });
            return;
          }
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
            data-changes-peek={changesPeek || undefined}
            data-changes-view={showingChanges || undefined}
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
                    id: detailBodyId,
                    ref: detailBody,
                    tabIndex: 0,
                    role: "group",
                    "aria-label": showingChanges ? "Milestone changes" : "Milestone details",
                    inert: movingBetweenStops,
                    "aria-busy": movingBetweenStops,
                  }
                : swipeMilestones
            }
            onDismiss={panel ? close : undefined}
            actions={
              panel ? (
                showAdvance && (
                  <div className="timeline-advance timeline-advance-group">
                    {hasChanges && (
                      <TimelineChangesControl
                        milestone={panel}
                        sources={sources}
                        selectedEvidenceId={chosenId}
                        onHighlightEvidence={onChangeHighlight}
                        stacked={stacked}
                        width={stageWidth}
                        panelRef={inspector}
                        inlineBodyId={inlineChanges ? detailBodyId : undefined}
                        inlineTriggerRef={changesTrigger}
                        open={inlineChanges ? showingChanges : stacked ? changesOpen : changesPeek}
                        disabled={returning || movingBetweenStops}
                        onOpenChange={(open) => {
                          if (open) closeHelp();
                          else setHighlight(undefined);
                          setChangesFor(open ? panel.id : undefined);
                        }}
                      />
                    )}
                    {!showingChanges && milestones.length > 1 && (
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
                endNote={panel.id === last?.id ? endNote : undefined}
                showChanges={false}
                changesOnly={showingChanges}
                selectedEvidenceId={chosenId}
                onHighlightEvidence={onChangeHighlight}
                sources={sources}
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
