import { useEffect, useReducer } from "react";
import type { Milestone, TimelinePosition } from "../components/UI/Timeline/Timeline";
import { findBatchIndexForMilestone, type TimelineBatch } from "../utils/timeline";

export type TimelinePreview = {
  milestone: string;
  change?: string;
  tick?: number;
};

type PreviewSource = "scrubber" | "map-marker" | "map-change";

/** Canonical named timeline interaction events used across views, triggers, and tests. */
export const TIMELINE_EVENT = {
  VISIT: "timeline.visit",
  SELECT_BATCH: "timeline.select-batch",
  SYNC_BATCH: "timeline.sync-batch",
  CLOSE_MILESTONE: "timeline.close-milestone",
  CANCEL_TRAVEL: "timeline.cancel-travel",
  ARRIVE: "timeline.arrive",
  RESTORE_OVERVIEW_FOCUS: "timeline.restore-overview-focus",
  PREVIEW: "timeline.preview",
  HIGHLIGHT_CHANGE: "timeline.highlight-change",
  OPEN_CHANGES: "timeline.open-changes",
  OPEN_MEDIA: "timeline.open-media",
  CLOSE_CHANGES: "timeline.close-changes",
  OPEN_MEDIA_LIGHTBOX: "timeline.open-media-lightbox",
  SELECT_MEDIA_LIGHTBOX: "timeline.select-media-lightbox",
  STEP_MEDIA_LIGHTBOX: "timeline.step-media-lightbox",
  CLOSE_MEDIA_LIGHTBOX: "timeline.close-media-lightbox",
  CONTROLS: "timeline.controls",
  RECENTER: "timeline.recenter",
  VIEW_ADJUSTED: "timeline.view-adjusted",
  SCENE_READY: "timeline.scene-ready",
  SCENE_FAILED: "timeline.scene-failed",
  VISIBILITY: "timeline.visibility",
  MOTION_PREFERENCE: "timeline.motion-preference",
} as const;

export type TimelineEventId = (typeof TIMELINE_EVENT)[keyof typeof TIMELINE_EVENT];

export type TimelineChangesFocus = "changes" | "media";

export type TimelineChangesPanelState = {
  milestoneId: string;
  focus: TimelineChangesFocus;
};

export type TimelineLightboxState = {
  milestoneId: string;
  mediaId: string;
};

export type TimelineEvent =
  | { type: typeof TIMELINE_EVENT.VISIT; milestoneId: string; evidenceId?: string }
  | { type: typeof TIMELINE_EVENT.SELECT_BATCH; batchIndex: number }
  | { type: typeof TIMELINE_EVENT.SYNC_BATCH; batchIndex: number }
  | { type: typeof TIMELINE_EVENT.CLOSE_MILESTONE }
  | { type: typeof TIMELINE_EVENT.CANCEL_TRAVEL }
  | { type: typeof TIMELINE_EVENT.ARRIVE; transitionId: number }
  | { type: typeof TIMELINE_EVENT.RESTORE_OVERVIEW_FOCUS }
  | { type: typeof TIMELINE_EVENT.PREVIEW; source: PreviewSource; preview?: TimelinePreview }
  | { type: typeof TIMELINE_EVENT.HIGHLIGHT_CHANGE; milestoneId: string; evidenceId?: string }
  | { type: typeof TIMELINE_EVENT.OPEN_CHANGES; milestoneId: string }
  | { type: typeof TIMELINE_EVENT.OPEN_MEDIA; milestoneId: string }
  | { type: typeof TIMELINE_EVENT.CLOSE_CHANGES }
  | { type: typeof TIMELINE_EVENT.OPEN_MEDIA_LIGHTBOX; milestoneId: string; mediaId: string }
  | { type: typeof TIMELINE_EVENT.SELECT_MEDIA_LIGHTBOX; mediaId: string }
  | { type: typeof TIMELINE_EVENT.STEP_MEDIA_LIGHTBOX; direction: "previous" | "next" }
  | { type: typeof TIMELINE_EVENT.CLOSE_MEDIA_LIGHTBOX }
  | { type: typeof TIMELINE_EVENT.CONTROLS; open: boolean; dismissPeek: boolean }
  | { type: typeof TIMELINE_EVENT.RECENTER }
  | { type: typeof TIMELINE_EVENT.VIEW_ADJUSTED; adjusted: boolean }
  | { type: typeof TIMELINE_EVENT.SCENE_READY }
  | { type: typeof TIMELINE_EVENT.SCENE_FAILED }
  | { type: typeof TIMELINE_EVENT.VISIBILITY; visible: boolean }
  | { type: typeof TIMELINE_EVENT.MOTION_PREFERENCE; reduced: boolean };

type TimelineState = {
  position: TimelinePosition;
  batchIndex: number;
  transitionId: number;
  previews: Partial<Record<PreviewSource, TimelinePreview>>;
  chosenChange?: TimelinePreview;
  highlight?: TimelinePreview;
  changesPanel?: TimelineChangesPanelState;
  lightbox?: TimelineLightboxState;
  closingMilestone?: Milestone;
  focusOrigin?: string;
  controlsOpen: boolean;
  hasExplored: boolean;
  hasScrubbed: boolean;
  resetRequest: number;
  viewAdjusted: boolean;
  active: boolean;
  failed: boolean;
  visible: boolean;
  reduced: boolean;
};

const initialState: TimelineState = {
  position: { phase: "overview" },
  batchIndex: 0,
  transitionId: 0,
  previews: {},
  controlsOpen: false,
  hasExplored: false,
  hasScrubbed: false,
  resetRequest: 0,
  viewAdjusted: false,
  active: false,
  failed: false,
  visible: false,
  reduced: false,
};

function currentMilestone(position: TimelinePosition) {
  if (position.phase === "inspecting") return position.milestoneId;
  if ("fromId" in position) return position.fromId;
}

function clampBatchIndex(
  batchIndex: number,
  batches?: readonly TimelineBatch[],
): number {
  if (!batches?.length) return 0;
  return Math.max(0, Math.min(batches.length - 1, batchIndex));
}

function resolveBatchIndex(
  state: TimelineState,
  batches?: readonly TimelineBatch[],
): number {
  if (!batches?.length) return 0;
  const activeId =
    currentMilestone(state.position) ??
    ("toId" in state.position ? state.position.toId : undefined);
  if (activeId) {
    return findBatchIndexForMilestone(batches, activeId);
  }
  return clampBatchIndex(state.batchIndex, batches);
}

function arrive(state: TimelineState, transitionId: number): TimelineState {
  const { position } = state;
  if (!("transitionId" in position) || position.transitionId !== transitionId)
    return state;
  return {
    ...state,
    position: position.phase === "returning"
      ? { phase: "overview" }
      : { phase: "inspecting", milestoneId: position.toId },
  };
}

function finishTravel(state: TimelineState) {
  return arrive(state, state.transitionId);
}

function reduceTimeline(
  state: TimelineState,
  event: TimelineEvent,
  milestones: readonly Milestone[],
  batches?: readonly TimelineBatch[],
): TimelineState {
  switch (event.type) {
    case TIMELINE_EVENT.VISIT: {
      const destination = milestones.findIndex((m) => m.id === event.milestoneId);
      if (destination < 0) return state;
      const current = currentMilestone(state.position);
      const currentBatch = resolveBatchIndex(state, batches);
      const targetBatch = batches?.length
        ? findBatchIndexForMilestone(batches, event.milestoneId)
        : currentBatch;
      const next: TimelineState = {
        ...state,
        batchIndex: targetBatch,
        changesPanel: undefined,
        lightbox: undefined,
        controlsOpen: false,
        previews: {},
        chosenChange: event.evidenceId
          ? { milestone: event.milestoneId, change: event.evidenceId }
          : undefined,
        highlight: undefined,
        focusOrigin: event.milestoneId,
        hasExplored: true,
      };
      if (targetBatch !== currentBatch) {
        return {
          ...next,
          position: { phase: "inspecting", milestoneId: event.milestoneId },
        };
      }
      if (
        (state.position.phase === "inspecting" && current === event.milestoneId) ||
        ("toId" in state.position && state.position.toId === event.milestoneId)
      ) return next;
      if (!state.active || !state.visible || state.failed || state.reduced) {
        return {
          ...next,
          position: { phase: "inspecting", milestoneId: event.milestoneId },
        };
      }
      const transitionId = state.transitionId + 1;
      return {
        ...next,
        transitionId,
        position: current
          ? {
              phase: destination > milestones.findIndex((m) => m.id === current)
                ? "travelling"
                : "relocating",
              fromId: current,
              toId: event.milestoneId,
              transitionId,
            }
          : { phase: "focusing", toId: event.milestoneId, transitionId },
      };
    }
    case TIMELINE_EVENT.SELECT_BATCH: {
      const nextBatch = clampBatchIndex(event.batchIndex, batches);
      const firstMilestone = batches?.[nextBatch]?.milestones[0];
      const stayOverview =
        state.position.phase === "overview" ||
        state.position.phase === "returning";
      return {
        ...state,
        batchIndex: nextBatch,
        position: stayOverview
          ? { phase: "overview" }
          : firstMilestone
            ? { phase: "inspecting", milestoneId: firstMilestone.id }
            : state.position,
        focusOrigin:
          !stayOverview && firstMilestone ? firstMilestone.id : state.focusOrigin,
        closingMilestone: stayOverview ? undefined : state.closingMilestone,
        changesPanel: undefined,
        lightbox: undefined,
        controlsOpen: false,
        previews: {},
        chosenChange: undefined,
        highlight: undefined,
      };
    }
    case TIMELINE_EVENT.SYNC_BATCH:
      return state.batchIndex === event.batchIndex
        ? state
        : { ...state, batchIndex: event.batchIndex };
    case TIMELINE_EVENT.CLOSE_MILESTONE: {
      if (state.position.phase === "overview" || state.position.phase === "returning")
        return state;
      const current = currentMilestone(state.position);
      const animate = state.active && state.visible && !state.failed && !state.reduced;
      const transitionId = state.transitionId + Number(animate);
      return {
        ...state,
        batchIndex: resolveBatchIndex(state, batches),
        transitionId,
        position: animate
          ? { phase: "returning", transitionId }
          : { phase: "overview" },
        changesPanel: undefined,
        lightbox: undefined,
        controlsOpen: false,
        previews: {},
        chosenChange: undefined,
        highlight: undefined,
        closingMilestone: milestones.find((m) => m.id === current),
        focusOrigin: current ?? state.focusOrigin,
      };
    }
    case TIMELINE_EVENT.CANCEL_TRAVEL: {
      const { position } = state;
      const transitionId = state.transitionId + 1;
      if (position.phase === "focusing" || "fromId" in position) {
        return {
          ...state,
          transitionId,
          position: position.phase === "focusing"
            ? { phase: "returning", transitionId }
            : {
                phase: "relocating",
                fromId: position.fromId,
                toId: position.fromId,
                transitionId,
              },
        };
      }
      return state;
    }
    case TIMELINE_EVENT.ARRIVE:
      return arrive(state, event.transitionId);
    case TIMELINE_EVENT.RESTORE_OVERVIEW_FOCUS:
      return {
        ...state,
        focusOrigin: undefined,
        previews: { ...state.previews, scrubber: undefined },
      };
    case TIMELINE_EVENT.PREVIEW: {
      const previous = state.previews[event.source];
      const next = event.preview;
      if (previous?.milestone === next?.milestone && previous?.change === next?.change &&
          previous?.tick === next?.tick) return state;
      return {
        ...state,
        previews: { ...state.previews, [event.source]: next },
        hasScrubbed: state.hasScrubbed || (event.source === "scrubber" && Boolean(next)),
      };
    }
    case TIMELINE_EVENT.HIGHLIGHT_CHANGE:
      if (state.highlight?.milestone === event.milestoneId &&
          state.highlight.change === event.evidenceId) return state;
      return {
        ...state,
        highlight: { milestone: event.milestoneId, change: event.evidenceId },
      };
    case TIMELINE_EVENT.OPEN_CHANGES:
      return {
        ...state,
        changesPanel: { milestoneId: event.milestoneId, focus: "changes" },
        controlsOpen: false,
        lightbox: undefined,
      };
    case TIMELINE_EVENT.OPEN_MEDIA:
      return {
        ...state,
        changesPanel: { milestoneId: event.milestoneId, focus: "media" },
        controlsOpen: false,
        lightbox: undefined,
      };
    case TIMELINE_EVENT.CLOSE_CHANGES:
      return {
        ...state,
        changesPanel: undefined,
        lightbox: undefined,
        highlight: undefined,
      };
    case TIMELINE_EVENT.OPEN_MEDIA_LIGHTBOX: {
      const milestone = milestones.find((m) => m.id === event.milestoneId);
      const item = milestone?.media?.find((entry) => entry.id === event.mediaId);
      if (!milestone || !item) return state;
      return {
        ...state,
        lightbox: { milestoneId: milestone.id, mediaId: item.id },
        controlsOpen: false,
      };
    }
    case TIMELINE_EVENT.SELECT_MEDIA_LIGHTBOX: {
      if (!state.lightbox) return state;
      const milestone = milestones.find((m) => m.id === state.lightbox?.milestoneId);
      if (!milestone?.media?.some((entry) => entry.id === event.mediaId)) return state;
      if (state.lightbox.mediaId === event.mediaId) return state;
      return {
        ...state,
        lightbox: { ...state.lightbox, mediaId: event.mediaId },
      };
    }
    case TIMELINE_EVENT.STEP_MEDIA_LIGHTBOX: {
      if (!state.lightbox) return state;
      const milestone = milestones.find((m) => m.id === state.lightbox?.milestoneId);
      const media = milestone?.media;
      if (!media || media.length < 2) return state;
      const index = media.findIndex((entry) => entry.id === state.lightbox?.mediaId);
      if (index < 0) return state;
      const delta = event.direction === "next" ? 1 : -1;
      const nextItem = media[(index + delta + media.length) % media.length];
      return {
        ...state,
        lightbox: { milestoneId: state.lightbox.milestoneId, mediaId: nextItem.id },
      };
    }
    case TIMELINE_EVENT.CLOSE_MEDIA_LIGHTBOX:
      if (!state.lightbox) return state;
      return {
        ...state,
        lightbox: undefined,
      };
    case TIMELINE_EVENT.CONTROLS:
      if (state.controlsOpen === event.open && !event.dismissPeek) return state;
      return {
        ...state,
        controlsOpen: event.open,
        changesPanel: event.dismissPeek ? undefined : state.changesPanel,
        lightbox: event.dismissPeek ? undefined : state.lightbox,
        highlight: event.dismissPeek ? undefined : state.highlight,
      };
    case TIMELINE_EVENT.RECENTER:
      return { ...state, controlsOpen: false, resetRequest: state.resetRequest + 1 };
    case TIMELINE_EVENT.VIEW_ADJUSTED:
      return state.viewAdjusted === event.adjusted
        ? state : { ...state, viewAdjusted: event.adjusted };
    case TIMELINE_EVENT.SCENE_READY:
      return state.active ? state : { ...state, active: true };
    case TIMELINE_EVENT.SCENE_FAILED:
      return finishTravel({ ...state, failed: true });
    case TIMELINE_EVENT.VISIBILITY: {
      if (state.visible === event.visible) return state;
      const next = { ...state, visible: event.visible };
      return event.visible ? next : finishTravel(next);
    }
    case TIMELINE_EVENT.MOTION_PREFERENCE: {
      if (state.reduced === event.reduced) return state;
      const next = { ...state, reduced: event.reduced };
      return event.reduced ? finishTravel(next) : next;
    }
  }
}

export function useTimelineInteraction(
  milestones: readonly Milestone[],
  batches?: readonly TimelineBatch[],
) {
  const [state, dispatch] = useReducer(
    (current: TimelineState, event: TimelineEvent) =>
      reduceTimeline(current, event, milestones, batches),
    initialState,
  );
  const resolvedBatchIndex = resolveBatchIndex(state, batches);
  useEffect(() => {
    if (resolvedBatchIndex !== state.batchIndex) {
      dispatch({ type: TIMELINE_EVENT.SYNC_BATCH, batchIndex: resolvedBatchIndex });
    }
  }, [resolvedBatchIndex, state.batchIndex]);
  const effectiveState =
    resolvedBatchIndex === state.batchIndex
      ? state
      : { ...state, batchIndex: resolvedBatchIndex };
  return [effectiveState, dispatch] as const;
}
