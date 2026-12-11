import { useClientReady } from "../../../hooks/useClientReady";
import type { ComponentType } from "react";
import type {
  ResolvedTimelineLabels,
  TimelineBackdrop,
  TimelineChapter,
  TimelineLabels,
  TimelinePageSize,
  TimelineSceneKind,
} from "../../../utils/timeline";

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

export type MilestoneMediaDevice = "desktop" | "mobile" | "document" | "none";
export type MilestoneMediaScope = "stage" | "current" | "representative";
export type MilestoneMedia = {
  id: string;
  src: string;
  alt: string;
  title: string;
  width: number;
  height: number;
  caption?: string;
  device?: MilestoneMediaDevice;
  captureScope?: MilestoneMediaScope;
  dialogSize?: DialogSize;
  provenance?: "approved-original-documentation";
  evidenceId?: string;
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
  media?: readonly MilestoneMedia[];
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
  backdrop?: TimelineBackdrop;
  labels?: ResolvedTimelineLabels;
  focusedMilestoneId?: string;
  onHoverMilestone?: (id?: string) => void;
  activeEvidenceId?: string;
  activeEvidenceMilestoneId?: string;
  onPreviewChange?: (milestoneId?: string, evidenceId?: string) => void;
  resetRequest?: number;
  onViewAdjustedChange?: (adjusted: boolean) => void;
  onSelect: (milestoneId: string, evidenceId?: string) => void;
  onArrive: (transitionId: number) => void;
};

export type TimelineSceneDescriptor = {
  kind: TimelineSceneKind;
  component: ComponentType<TimelineSceneProps>;
};

export type TimelineSceneEntry =
  | ComponentType<TimelineSceneProps>
  | TimelineSceneDescriptor;

export type TimelinePresets = {
  scenes: Readonly<Record<string, TimelineSceneEntry>>;
  markers: Readonly<Record<string, ComponentType<TimelineMarkerProps>>>;
};

export type TimelineAppearance = { scene?: string; marker?: string };

export type TimelineProps = TimelineAppearance & {
  id?: string;
  "data-bundle-name"?: string;
  milestoneBundleName?: string;
  title: string;
  projectLabel?: string;
  introductionTitle?: string;
  introduction?: string;
  endNote?: string;
  sources: readonly TimelineSource[];
  milestones: readonly Milestone[];
  presets?: TimelinePresets;
  desktopChanges?: "flip" | "peek";
  labels?: TimelineLabels;
  backdrop?: TimelineBackdrop;
  pageSize?: TimelinePageSize;
  chapters?: readonly TimelineChapter[];
};

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  lazy,
  Suspense,
} from "react";
import { useFadingValue, useOverlayMotion, usePanelFlip } from "../../../hooks/useOverlayMotion";
import {
  TIMELINE_EVENT,
  useTimelineInteraction,
  type TimelinePreview,
} from "../../../hooks/useTimelineInteraction";
import type { DialogSize } from "../Dialog/Dialog";
import { Button } from "../Button/Button";
import { MilestoneViewer } from "./MilestoneViewer";
import { ScrubberScene } from "./ScrubberScene";
import { TimelineChangesControl } from "./TimelineChangesControl";
import { TimelineControls } from "./TimelineControls";
import { TimelineMediaLightbox } from "./TimelineMediaLightbox";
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
import {
  computeTimelineBatches,
  DEFAULT_TIMELINE_SCENE,
  effectiveTimelinePageSize,
  isThreeDScene,
  resolveSceneEntry,
  resolveTimelineLabels,
  timelineAppearance,
  type TimelineBackdropPosition,
} from "../../../utils/timeline";
const Viewport = lazy(() =>
  import("./RidgeViewport").then((m) => ({ default: m.RidgeViewport })),
);
const BACKDROP_POSITIONS: Record<TimelineBackdropPosition, string> = {
  center: "center",
  top: "center top",
  bottom: "center bottom",
  left: "left center",
  right: "right center",
};
const noopMarker = () => null;

export function Timeline({
  id: elementId,
  "data-bundle-name": bundleName,
  milestoneBundleName,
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
  labels,
  backdrop,
  pageSize,
  chapters,
}: TimelineProps) {
  const resolvedLabels = resolveTimelineLabels(labels);
  const appearance = timelineAppearance({ scene, marker });
  const resolvedScene = resolveSceneEntry(presets?.scenes[appearance.scene]);
  const sceneComponent = resolvedScene?.component;
  const is3D = isThreeDScene(appearance.scene, presets);
  const stage = useRef<HTMLDivElement>(null);
  const { width: stageWidth } = useElementSize(stage);
  // Match the container queries for stacked and compact desktop panels.
  const stacked = stageWidth < 680;
  const effectivePageSize = effectiveTimelinePageSize(pageSize, stacked);
  const batches = useMemo(
    () => computeTimelineBatches(milestones, effectivePageSize, chapters),
    [milestones, effectivePageSize, chapters],
  );
  const [interaction, dispatch] = useTimelineInteraction(milestones, batches);
  const {
    active, failed, visible, reduced, position, changesPanel, lightbox, chosenChange,
    closingMilestone, focusOrigin, highlight, resetRequest, viewAdjusted,
    hasExplored, hasScrubbed, controlsOpen: helpOpen,
  } = interaction;
  const activeBatchIndex = interaction.batchIndex ?? 0;
  const visibleMilestones = batches[activeBatchIndex]?.milestones ?? milestones;
  const hasBatches = batches.length > 1;
  const useHtmlScene = !is3D || failed;
  const scrubPreview = interaction.previews.scrubber;
  const ready = useClientReady();
  const inlineChanges = !stacked && (desktopChanges === "flip" || stageWidth < 1160);
  const updateControls = useCallback((open: boolean) => {
    dispatch({
      type: TIMELINE_EVENT.CONTROLS,
      open,
      dismissPeek: open && !stacked && !inlineChanges,
    });
  }, [dispatch, stacked, inlineChanges]);
  const help = usePreviewPopover({ open: helpOpen, onOpenChange: updateControls });
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () =>
      dispatch({ type: TIMELINE_EVENT.MOTION_PREFERENCE, reduced: mq.matches });
    sync();
    mq.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) =>
      dispatch({ type: TIMELINE_EVENT.VISIBILITY, visible: entry.isIntersecting }),
    );
    if (root.current) observer.observe(root.current);
    return () => {
      observer.disconnect();
      mq.removeEventListener("change", sync);
    };
  }, [dispatch]);
  const transition =
    "transitionId" in position ? position.transitionId : undefined;
  const inspecting = position.phase === "inspecting";
  const showIntro = !hasExplored && position.phase === "overview";
  const canPan =
    active &&
    visible &&
    !failed &&
    transition === undefined &&
    !sceneComponent &&
    is3D;
  const canCancelTravel =
    "toId" in position &&
    (!("fromId" in position) || position.fromId !== position.toId);
  const visitMilestone = useCallback(
    (milestoneId: string, evidenceId?: string) => {
      dispatch({ type: TIMELINE_EVENT.VISIT, milestoneId, evidenceId });
    },
    [dispatch],
  );
  const selectFromScene = useCallback(
    (milestoneId: string, evidenceId?: string) => {
      const b = Array.from(
        root.current?.querySelectorAll<HTMLButtonElement>(
          "button[data-waypoint]",
        ) ?? [],
      ).find((el) => el.dataset.waypoint === milestoneId);
      b?.focus({ preventScroll: true });
      visitMilestone(milestoneId, evidenceId);
    },
    [visitMilestone],
  );
  const inspector = useRef<HTMLDivElement>(null);
  const detailBody = useRef<HTMLDivElement>(null);
  const detailBodyId = useId();
  const changesTrigger = useRef<HTMLButtonElement>(null);
  const mediaTrigger = useRef<HTMLButtonElement>(null);
  const lastReverseState = useRef<{ milestoneId?: string; showing: boolean; focus: "changes" | "media" }>({
    showing: false,
    focus: "changes",
  });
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
    position.phase === "inspecting"
      ? position.milestoneId
      : "fromId" in position
        ? position.fromId
        : undefined;
  const highlightEvidence = useCallback(
    (evidenceId?: string) => {
      if (id) dispatch({ type: TIMELINE_EVENT.HIGHLIGHT_CHANGE, milestoneId: id, evidenceId });
    },
    [dispatch, id],
  );
  const index = milestones.findIndex((m) => m.id === id);
  const selected = milestones[index];
  const returning = position.phase === "returning";
  const panel = selected ?? (returning ? closingMilestone : undefined);
  const hasChanges = Boolean(panel?.evidence.length);
  const hasMedia = Boolean(panel?.media?.length);
  const hasReverseContent = hasChanges || hasMedia;
  const changesOpen = Boolean(selected && changesPanel?.milestoneId === selected.id);
  const changesFocus = changesOpen ? changesPanel?.focus : undefined;
  const requestedFace = inlineChanges && changesOpen ? selected?.id : undefined;
  const displayedFace = usePanelFlip(inspector, requestedFace, inlineChanges && inspecting && !reduced);
  const showingChanges = inlineChanges && inspecting && Boolean(
    selected && displayedFace === selected.id,
  );
  const changesPeek = !stacked && !inlineChanges && changesOpen && !helpOpen;
  const onChangeHighlight = active && visible && !failed ? highlightEvidence : undefined;
  const lightboxMilestone = lightbox
    ? milestones.find((m) => m.id === lightbox.milestoneId)
    : undefined;
  const lightboxItems = lightboxMilestone?.media ?? [];
  const lightboxOpen = Boolean(
    lightbox && lightboxMilestone && lightboxItems.length > 0,
  );
  const openMediaLightbox = useCallback(
    (milestoneId: string, mediaId: string) => {
      dispatch({
        type: TIMELINE_EVENT.OPEN_MEDIA_LIGHTBOX,
        milestoneId,
        mediaId,
      });
    },
    [dispatch],
  );
  const openPanelMedia = useMemo(
    () => (panel ? (mediaId: string) => openMediaLightbox(panel.id, mediaId) : undefined),
    [openMediaLightbox, panel],
  );
  useEffect(() => {
    if (!showingChanges || !detailBody.current || changesFocus === "media") return;
    detailBody.current.scrollTop = 0;
    detailBody.current.focus({ preventScroll: true });
  }, [showingChanges, changesFocus]);
  useEffect(() => {
    const previous = lastReverseState.current;
    if (
      previous.showing &&
      !showingChanges &&
      inspecting &&
      !changesOpen &&
      id &&
      previous.milestoneId === id
    ) {
      const target =
        previous.focus === "media"
          ? (mediaTrigger.current ?? changesTrigger.current)
          : (changesTrigger.current ?? mediaTrigger.current);
      target?.focus({ preventScroll: true });
    }
    lastReverseState.current = {
      milestoneId: id,
      showing: showingChanges,
      focus: showingChanges ? (changesFocus ?? "changes") : previous.focus,
    };
  }, [showingChanges, inspecting, changesOpen, id, changesFocus]);
  const showAdvance = milestones.length > 1 || hasReverseContent;
  const hideForHelp = !stacked && helpOpen;
  const panelOpen = Boolean(selected && (stacked || !hideForHelp));
  const previewingPanel = !stacked && panelOpen && !changesPeek && Boolean(scrubPreview);
  const detailsMotion = useOverlayMotion(
    stacked ? "idle" : hideForHelp ? "hide" : previewingPanel ? "fade-out" : panelOpen ? "enter" : "exit",
    "timeline.details",
  );
  const firstMilestone = milestones[0];
  const prevMilestone = milestones[index - 1];
  const prevTitle = prevMilestone?.label ?? prevMilestone?.title;
  const nextMilestone = milestones[index + 1];
  const nextTitle = nextMilestone?.label ?? nextMilestone?.title;
  const nextLabel = nextMilestone
    ? `Next · ${nextTitle}`
    : resolvedLabels.back_to_start;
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
    dispatch({ type: TIMELINE_EVENT.CLOSE_MILESTONE });
  }
  useEffect(() => {
    if (position.phase === "overview" && focusOrigin) {
      const button = Array.from(
        rail.current?.querySelectorAll<HTMLButtonElement>("[data-waypoint]") ??
          [],
      ).find((button) => button.dataset.waypoint === focusOrigin);
      button?.focus({ preventScroll: true });
      dispatch({ type: TIMELINE_EVENT.RESTORE_OVERVIEW_FOCUS });
    }
  }, [dispatch, focusOrigin, position.phase]);
  const swipeMilestones = useTouchSwipe(
    hasStops && !helpOpen && !changesPanel && !lightboxOpen &&
      (position.phase === "overview" || inspecting)
      ? (direction) => {
          const destination = direction === "previous"
            ? milestones[index - 1]
            : nextMilestone ?? (milestones.length > 1 ? firstMilestone : undefined);
          if (destination) visitMilestone(destination.id);
        }
      : undefined,
  );
  const destinationId = "toId" in position ? position.toId : undefined;
  const destination = milestones.find((m) => m.id === destinationId);
  const movingBetweenStops =
    !reduced &&
    Boolean(
      destination &&
      (position.phase === "travelling" ||
        position.phase === "relocating"),
    );
  const previewItem = scrubPreview ?? interaction.previews["map-change"];
  const preview =
    milestones.find((m) =>
      m.id === (previewItem?.milestone ?? interaction.previews["map-marker"]?.milestone),
    ) ?? destination ?? selected;
  const previewEvidence = preview?.evidence.find(
    (change) => change.id === previewItem?.change,
  );
  const subhead =
    previewEvidence?.summary ?? (scrubPreview ? preview?.outcome : undefined);
  // null identifies the overview, undefined removes the heading in detail view.
  const heading = useFadingValue(scrubPreview?.milestone ?? (selected ? undefined : null), "timeline.title", reduced);
  const headingMilestone = milestones.find((milestone) => milestone.id === heading.displayed);
  const summary = useFadingValue(subhead, "timeline.subhead", reduced);
  function previewScrubber(preview?: TimelinePreview) {
    dispatch({ type: TIMELINE_EVENT.PREVIEW, source: "scrubber", preview });
  }
  const previewMapMarker = useCallback((milestone?: string) => {
    dispatch({
      type: TIMELINE_EVENT.PREVIEW,
      source: "map-marker",
      preview: milestone ? { milestone } : undefined,
    });
  }, [dispatch]);
  const previewMapChange = useCallback((milestone?: string, change?: string) => {
    dispatch({
      type: TIMELINE_EVENT.PREVIEW,
      source: "map-change",
      preview: milestone && change ? { milestone, change } : undefined,
    });
  }, [dispatch]);
  const reportViewAdjusted = useCallback((adjusted: boolean) => {
    dispatch({ type: TIMELINE_EVENT.VIEW_ADJUSTED, adjusted });
  }, [dispatch]);
  const arrive = useCallback((transitionId: number) => {
    dispatch({ type: TIMELINE_EVENT.ARRIVE, transitionId });
  }, [dispatch]);
  const last = milestones.at(-1);
  const backdropSrc =
    backdrop?.src ??
    (appearance.scene === DEFAULT_TIMELINE_SCENE
      ? "assets/shared/timeline/alpine-horizon.jpg"
      : undefined);
  const backdropPosition = backdrop?.position
    ? BACKDROP_POSITIONS[backdrop.position]
    : backdrop?.src
      ? "center"
      : "center 30%";
  const HtmlScene =
    !failed && resolvedScene?.kind === "html"
      ? resolvedScene.component
      : ScrubberScene;
  return (
    <section
      id={elementId}
      data-bundle-name={bundleName}
      ref={root}
      data-phase={position.phase}
      data-scene={appearance.scene}
      data-scene-kind={useHtmlScene ? "html" : "3d"}
      data-transition-id={transition}
      className="timeline-reader"
      aria-label={title}
      onKeyDown={(e) => {
        if (!e.currentTarget.contains(e.target as Node)) return;
        if (helpOpen || lightboxOpen) return;
        if (e.key === "Escape" && canCancelTravel) {
          e.preventDefault();
          dispatch({ type: TIMELINE_EVENT.CANCEL_TRAVEL });
          return;
        }
        if (!inspecting || !selected) return;
        if (e.key === "Escape") {
          e.preventDefault();
          if (inlineChanges && changesOpen) {
            dispatch({ type: TIMELINE_EVENT.CLOSE_CHANGES });
            changesTrigger.current?.focus({ preventScroll: true });
            return;
          }
          close();
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (prevMilestone) visitMilestone(prevMilestone.id);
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
              ready && backdropSrc
                ? `url("${new URL(assetUrl(backdropSrc), document.baseURI).href}")`
                : "none",
            "--timeline-backdrop-position": backdropPosition,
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
                aria-label={resolvedLabels.return_label}
                title={resolvedLabels.return_label}
              >
                <Icon type="collapse" size={12} />
                <Icon type="map-layers" size={15} />
                {projectLabel
                  ? `${projectLabel} / ${resolvedLabels.section_label}`
                  : resolvedLabels.section_label}
              </Button>
            ) : (
              (projectLabel || labels?.section_label) && (
                <span>
                  {projectLabel
                    ? `${projectLabel} / ${resolvedLabels.section_label}`
                    : resolvedLabels.section_label}
                </span>
              )
            )}
            {hasStops && (
              <TimelineControls
                help={help}
                stacked={stacked}
                width={stageWidth}
                is3D={!useHtmlScene}
                canPan={canPan}
                canCancelTravel={canCancelTravel}
                inspecting={inspecting}
                hasPanel={Boolean(panel)}
                hasSelection={Boolean(selected)}
                hasEvidence={milestones.some((milestone) => milestone.evidence.length > 0)}
                hasMultipleMilestones={milestones.length > 1}
                viewAdjusted={viewAdjusted}
                onRecenter={() => dispatch({ type: TIMELINE_EVENT.RECENTER })}
              />
            )}
            {heading.displayed !== undefined && (
              <h2 {...heading.props} className={headingMilestone ? "timeline-milestone-title" : undefined}>
                {headingMilestone?.label ?? headingMilestone?.title ?? title}
              </h2>
            )}
            {summary.displayed && <p className="timeline-preview-subhead" {...summary.props}>{summary.displayed}</p>}
            {!subhead && showIntro && !hasScrubbed && hasStops && visible && (
              <p className="timeline-intro">{resolvedLabels.intro_prompt}</p>
            )}
          </header>
          {ready && milestones.length > 0 && (
            <div
              className="timeline-canvas"
              data-touch-swipe={(!sceneComponent || useHtmlScene) || undefined}
              {...(!sceneComponent || useHtmlScene ? swipeMilestones : undefined)}
            >
              {useHtmlScene ? (
                <HtmlScene
                  milestones={visibleMilestones}
                  stacked={stacked}
                  showIntro={showIntro}
                  position={position}
                  reducedMotion={reduced}
                  Marker={(presets?.markers[appearance.marker] ?? noopMarker) as ComponentType<TimelineMarkerProps>}
                  backdrop={backdrop}
                  labels={resolvedLabels}
                  focusedMilestoneId={scrubPreview?.milestone}
                  onHoverMilestone={previewMapMarker}
                  onPreviewChange={previewMapChange}
                  activeEvidenceMilestoneId={previewItem?.milestone ?? id}
                  activeEvidenceId={
                    previewItem?.change ??
                    (highlight?.milestone === id ? highlight?.change : undefined) ??
                    chosenId
                  }
                  resetRequest={resetRequest}
                  onViewAdjustedChange={reportViewAdjusted}
                  onArrive={arrive}
                  onSelect={selectFromScene}
                />
              ) : (
                visible && (
                  <SceneBoundary onFailure={() => dispatch({ type: TIMELINE_EVENT.SCENE_FAILED })}>
                    <Suspense fallback={null}>
                      <Viewport
                        Scene={sceneComponent}
                        Marker={presets?.markers[appearance.marker]}
                        milestones={visibleMilestones}
                        stacked={stacked}
                        showIntro={showIntro}
                        backdrop={backdrop}
                        labels={resolvedLabels}
                        focusedMilestoneId={scrubPreview?.milestone}
                        onHoverMilestone={previewMapMarker}
                        resetRequest={resetRequest}
                        onViewAdjustedChange={reportViewAdjusted}
                        onPreviewChange={previewMapChange}
                        activeEvidenceMilestoneId={previewItem?.milestone ?? id}
                        activeEvidenceId={
                          previewItem?.change ??
                          (highlight?.milestone === id
                            ? highlight?.change
                            : undefined) ??
                          chosenId
                        }
                        position={position}
                        reducedMotion={reduced}
                        onArrive={arrive}
                        onSelect={selectFromScene}
                        onReady={() => dispatch({ type: TIMELINE_EVENT.SCENE_READY })}
                        onFailure={() => dispatch({ type: TIMELINE_EVENT.SCENE_FAILED })}
                      />
                    </Suspense>
                  </SceneBoundary>
                )
              )}
            </div>
          )}
          {hasStops && (
            <TimelineScrubber
              rail={rail}
              width={railSize.width}
              milestones={visibleMilestones}
              batches={batches}
              activeBatchIndex={activeBatchIndex}
              onSelectBatch={(batchIndex) =>
                dispatch({ type: TIMELINE_EVENT.SELECT_BATCH, batchIndex })
              }
              onCrossBatch={(direction) => {
                const target =
                  direction === "previous"
                    ? batches[activeBatchIndex - 1]?.milestones.at(-1)
                    : batches[activeBatchIndex + 1]?.milestones[0];
                if (target) visitMilestone(target.id);
              }}
              selectedId={id}
              destinationId={destination?.id}
              preview={preview}
              previewEvidence={previewEvidence}
              scrubPreview={scrubPreview}
              reduced={reduced}
              onPreviewChange={previewScrubber}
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
                    {hasReverseContent && (
                      <TimelineChangesControl
                        milestone={panel}
                        sources={sources}
                        selectedEvidenceId={chosenId}
                        onHighlightEvidence={onChangeHighlight}
                        onOpenMediaLightbox={openPanelMedia}
                        activeMediaId={lightbox?.milestoneId === panel.id ? lightbox.mediaId : undefined}
                        lightboxOpen={lightboxOpen}
                        changesFocus={changesFocus}
                        stacked={stacked}
                        width={stageWidth}
                        panelRef={inspector}
                        inlineBodyId={inlineChanges ? detailBodyId : undefined}
                        inlineTriggerRef={changesTrigger}
                        mediaTriggerRef={mediaTrigger}
                        open={inlineChanges ? showingChanges : stacked ? changesOpen : changesPeek}
                        disabled={returning || movingBetweenStops}
                        labels={labels}
                        onOpenChanges={() =>
                          dispatch({ type: TIMELINE_EVENT.OPEN_CHANGES, milestoneId: panel.id })
                        }
                        onOpenMedia={() =>
                          dispatch({ type: TIMELINE_EVENT.OPEN_MEDIA, milestoneId: panel.id })
                        }
                        onCloseChanges={() =>
                          dispatch({ type: TIMELINE_EVENT.CLOSE_CHANGES })
                        }
                      />
                    )}
                    {hasBatches && !showingChanges && prevMilestone && (
                      <Button
                        variant={stacked ? "secondary" : "text"}
                        aria-label={`Previous · ${prevTitle}`}
                        disabled={returning || movingBetweenStops}
                        onClick={() => visitMilestone(prevMilestone.id)}
                      >
                        <Icon type="collapse" size={14} />
                        {stacked && prevMilestone
                          ? "Previous"
                          : `Previous · ${prevTitle}`}
                      </Button>
                    )}
                    {!showingChanges && milestones.length > 1 && (
                      <Button
                        variant={stacked ? "secondary" : "primary"}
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
                  {resolvedLabels.explore_cta}
                  <Icon type="expand" size={14} />
                </Button>
              )
            }
          >
            {panel ? (
              <MilestoneViewer
                key={panel.id}
                data-bundle-name={milestoneBundleName}
                milestone={panel}
                endNote={panel.id === last?.id ? endNote : undefined}
                showChanges={false}
                changesOnly={showingChanges}
                selectedEvidenceId={chosenId}
                onHighlightEvidence={onChangeHighlight}
                onOpenMedia={openPanelMedia}
                activeMediaId={lightbox?.milestoneId === panel.id ? lightbox.mediaId : undefined}
                changesFocus={showingChanges ? changesFocus : undefined}
                sources={sources}
                labels={labels}
              />
            ) : (
              <>
                <h3>{introductionTitle ?? resolvedLabels.intro_title}</h3>
                <p>{introduction ?? resolvedLabels.intro_prompt}</p>
              </>
            )}
          </TimelinePanel>
        )}
      </div>
      {milestones.length === 0 ? (
        <p>{resolvedLabels.empty_message}</p>
      ) : (
        !ready && (
          <ol>
            {milestones.map((m) => (
              <li key={m.id}>
                <MilestoneViewer
                  id={m.id}
                  data-bundle-name={milestoneBundleName}
                  milestone={m}
                  sources={sources}
                  labels={labels}
                  endNote={m.id === last?.id ? endNote : undefined}
                />
              </li>
            ))}
          </ol>
        )
      )}
      <TimelineMediaLightbox
        open={lightboxOpen}
        milestoneTitle={lightboxMilestone?.label ?? lightboxMilestone?.title ?? title}
        items={lightboxItems}
        activeMediaId={lightbox?.mediaId}
        onClose={() => dispatch({ type: TIMELINE_EVENT.CLOSE_MEDIA_LIGHTBOX })}
        onSelectMedia={(mediaId) =>
          dispatch({ type: TIMELINE_EVENT.SELECT_MEDIA_LIGHTBOX, mediaId })
        }
        onStepMedia={(direction) =>
          dispatch({ type: TIMELINE_EVENT.STEP_MEDIA_LIGHTBOX, direction })
        }
      />
    </section>
  );
}
