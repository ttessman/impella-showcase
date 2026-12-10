import { useReducer } from "react";
import type { Milestone, TimelinePosition } from "../components/UI/Timeline/Timeline";

export type TimelinePreview = {
  milestone: string;
  change?: string;
  tick?: number;
};

type PreviewSource = "scrubber" | "map-marker" | "map-change";

type TimelineEvent =
  | { type: "visit"; milestoneId: string; evidenceId?: string }
  | { type: "close-milestone" }
  | { type: "cancel-travel" }
  | { type: "arrive"; transitionId: number }
  | { type: "restore-overview-focus" }
  | { type: "preview"; source: PreviewSource; preview?: TimelinePreview }
  | { type: "highlight-change"; milestoneId: string; evidenceId?: string }
  | { type: "changes"; milestoneId?: string }
  | { type: "controls"; open: boolean; dismissPeek: boolean }
  | { type: "recenter" }
  | { type: "view-adjusted"; adjusted: boolean }
  | { type: "scene-ready" }
  | { type: "scene-failed" }
  | { type: "visibility"; visible: boolean }
  | { type: "motion-preference"; reduced: boolean };

type TimelineState = {
  position: TimelinePosition;
  transitionId: number;
  previews: Partial<Record<PreviewSource, TimelinePreview>>;
  chosenChange?: TimelinePreview;
  highlight?: TimelinePreview;
  changesFor?: string;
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
): TimelineState {
  switch (event.type) {
    case "visit": {
      const destination = milestones.findIndex((m) => m.id === event.milestoneId);
      if (destination < 0) return state;
      const current = currentMilestone(state.position);
      const next: TimelineState = {
        ...state,
        changesFor: undefined,
        controlsOpen: false,
        previews: {},
        chosenChange: event.evidenceId
          ? { milestone: event.milestoneId, change: event.evidenceId }
          : undefined,
        highlight: undefined,
        focusOrigin: event.milestoneId,
        hasExplored: true,
      };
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
    case "close-milestone": {
      if (state.position.phase === "overview" || state.position.phase === "returning")
        return state;
      const current = currentMilestone(state.position);
      const animate = state.active && state.visible && !state.failed && !state.reduced;
      const transitionId = state.transitionId + Number(animate);
      return {
        ...state,
        transitionId,
        position: animate
          ? { phase: "returning", transitionId }
          : { phase: "overview" },
        changesFor: undefined,
        controlsOpen: false,
        previews: {},
        chosenChange: undefined,
        highlight: undefined,
        closingMilestone: milestones.find((m) => m.id === current),
        focusOrigin: current ?? state.focusOrigin,
      };
    }
    case "cancel-travel": {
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
    case "arrive":
      return arrive(state, event.transitionId);
    case "restore-overview-focus":
      return {
        ...state,
        focusOrigin: undefined,
        previews: { ...state.previews, scrubber: undefined },
      };
    case "preview": {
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
    case "highlight-change":
      if (state.highlight?.milestone === event.milestoneId &&
          state.highlight.change === event.evidenceId) return state;
      return {
        ...state,
        highlight: { milestone: event.milestoneId, change: event.evidenceId },
      };
    case "changes":
      return {
        ...state,
        changesFor: event.milestoneId,
        controlsOpen: event.milestoneId ? false : state.controlsOpen,
        highlight: event.milestoneId ? state.highlight : undefined,
      };
    case "controls":
      if (state.controlsOpen === event.open) return state;
      return {
        ...state,
        controlsOpen: event.open,
        changesFor: event.dismissPeek ? undefined : state.changesFor,
        highlight: event.dismissPeek ? undefined : state.highlight,
      };
    case "recenter":
      return { ...state, controlsOpen: false, resetRequest: state.resetRequest + 1 };
    case "view-adjusted":
      return state.viewAdjusted === event.adjusted
        ? state : { ...state, viewAdjusted: event.adjusted };
    case "scene-ready":
      return state.active ? state : { ...state, active: true };
    case "scene-failed":
      return finishTravel({ ...state, failed: true });
    case "visibility": {
      if (state.visible === event.visible) return state;
      const next = { ...state, visible: event.visible };
      return event.visible ? next : finishTravel(next);
    }
    case "motion-preference": {
      if (state.reduced === event.reduced) return state;
      const next = { ...state, reduced: event.reduced };
      return event.reduced ? finishTravel(next) : next;
    }
  }
}

export function useTimelineInteraction(milestones: readonly Milestone[]) {
  return useReducer(
    (state: TimelineState, event: TimelineEvent) => reduceTimeline(state, event, milestones),
    initialState,
  );
}
