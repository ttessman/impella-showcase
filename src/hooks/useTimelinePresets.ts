import { createContext, useContext } from "react";
import type { ComponentType } from "react";
import type {
  TimelineMarkerProps,
  TimelinePresets,
  TimelineSceneEntry,
} from "../components/UI/Timeline/Timeline";

export type SiteTimelinePresets = {
  scenes?: Readonly<Record<string, TimelineSceneEntry>>;
  markers?: Readonly<Record<string, ComponentType<TimelineMarkerProps>>>;
};

const emptyPresets: TimelinePresets = { scenes: {}, markers: {} };

export const TimelinePresetsContext =
  createContext<TimelinePresets>(emptyPresets);

export function useTimelinePresets() {
  return useContext(TimelinePresetsContext);
}
