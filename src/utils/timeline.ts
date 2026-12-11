import type { ComponentType } from "react";
import type {
  Milestone,
  TimelineAppearance,
  TimelinePresets,
  TimelineSceneEntry,
  TimelineSceneProps,
} from "../components/UI/Timeline/Timeline";

export const DEFAULT_TIMELINE_SCENE = "ridge";
export const SCRUBBER_TIMELINE_SCENE = "scrubber";
export const DEFAULT_TIMELINE_MARKER = "diamond";
export const sharedTimelineScenes: ReadonlySet<string> = new Set([
  DEFAULT_TIMELINE_SCENE,
  SCRUBBER_TIMELINE_SCENE,
]);
export const sharedTimelineMarkers: ReadonlySet<string> = new Set([
  DEFAULT_TIMELINE_MARKER,
]);

export const TIMELINE_PAGE_SIZES = [10, 25, 50, 100] as const;
export const DEFAULT_TIMELINE_PAGE_SIZE = 10;
export const MOBILE_TIMELINE_PAGE_SIZE = 10;

export type TimelineSceneKind = "3d" | "html";
export type TimelineBackdropPosition =
  | "center"
  | "top"
  | "bottom"
  | "left"
  | "right";
export type TimelineBackdrop = {
  src: string;
  position?: TimelineBackdropPosition;
};

export type TimelineLabels = {
  section_label?: string;
  return_label?: string;
  intro_title?: string;
  intro_prompt?: string;
  explore_cta?: string;
  contribution_heading?: string;
  change_singular?: string;
  change_plural?: string;
  personal_change_singular?: string;
  personal_change_plural?: string;
  visual_evidence_heading?: string;
  media_singular?: string;
  media_plural?: string;
  back_to_start?: string;
  empty_message?: string;
};

export type ResolvedTimelineLabels = Required<TimelineLabels>;

export const DEFAULT_TIMELINE_LABELS: ResolvedTimelineLabels = {
  section_label: "Project history",
  return_label: "Return to project history",
  intro_title: "Follow the milestones",
  intro_prompt: "Choose a milestone to see what changed.",
  explore_cta: "Explore the project",
  contribution_heading: "My contribution",
  change_singular: "change",
  change_plural: "changes",
  personal_change_singular: "My change",
  personal_change_plural: "My changes",
  visual_evidence_heading: "Visual evidence",
  media_singular: "image",
  media_plural: "images",
  back_to_start: "Back to start",
  empty_message: "No milestones yet.",
};

export type TimelinePageSize = (typeof TIMELINE_PAGE_SIZES)[number];
export type TimelineChapter = {
  id: string;
  label: string;
  startMilestoneId: string;
};
export type TimelineBatch = {
  index: number;
  id: string;
  label: string;
  rangeLabel: string;
  startIndex: number;
  endIndex: number;
  milestones: readonly Milestone[];
};

export function resolveTimelineLabels(
  labels?: TimelineLabels,
): ResolvedTimelineLabels {
  if (!labels) return DEFAULT_TIMELINE_LABELS;
  const pick = <K extends keyof ResolvedTimelineLabels>(key: K): string => {
    const value = labels[key];
    return typeof value === "string" && value.trim()
      ? value
      : DEFAULT_TIMELINE_LABELS[key];
  };
  return {
    section_label: pick("section_label"),
    return_label: pick("return_label"),
    intro_title: pick("intro_title"),
    intro_prompt: pick("intro_prompt"),
    explore_cta: pick("explore_cta"),
    contribution_heading: pick("contribution_heading"),
    change_singular: pick("change_singular"),
    change_plural: pick("change_plural"),
    personal_change_singular: pick("personal_change_singular"),
    personal_change_plural: pick("personal_change_plural"),
    visual_evidence_heading: pick("visual_evidence_heading"),
    media_singular: pick("media_singular"),
    media_plural: pick("media_plural"),
    back_to_start: pick("back_to_start"),
    empty_message: pick("empty_message"),
  };
}

export function resolveSceneEntry(
  entry?: TimelineSceneEntry,
): { kind: TimelineSceneKind; component: ComponentType<TimelineSceneProps> } | undefined {
  if (!entry) return undefined;
  if (typeof entry === "function") return { kind: "3d", component: entry };
  return entry;
}

export function isThreeDScene(
  sceneName: string,
  presets?: TimelinePresets,
): boolean {
  if (sceneName === SCRUBBER_TIMELINE_SCENE) return false;
  if (sceneName === DEFAULT_TIMELINE_SCENE) return true;
  const resolved = resolveSceneEntry(presets?.scenes[sceneName]);
  return (resolved?.kind ?? "3d") === "3d";
}

export function effectiveTimelinePageSize(
  pageSize: TimelinePageSize | undefined,
  stacked: boolean,
): number {
  const base = pageSize ?? DEFAULT_TIMELINE_PAGE_SIZE;
  return stacked ? Math.min(base, MOBILE_TIMELINE_PAGE_SIZE) : base;
}

function formatBatchRangeLabel(chunk: readonly Milestone[]): string {
  const first = chunk[0];
  const last = chunk[chunk.length - 1];
  const start = timelineMonth(first.start);
  const end = timelineMonth(last.end);
  return start === end ? start : `${start} – ${end}`;
}

export function computeTimelineBatches(
  milestones: readonly Milestone[],
  effectivePageSize: number,
  chapters?: readonly TimelineChapter[],
): TimelineBatch[] {
  if (milestones.length === 0) return [];
  const size = Math.max(1, effectivePageSize);
  if (milestones.length <= size) {
    const rangeLabel = formatBatchRangeLabel(milestones);
    return [
      {
        index: 0,
        id: "batch-1",
        label: rangeLabel,
        rangeLabel,
        startIndex: 0,
        endIndex: milestones.length - 1,
        milestones,
      },
    ];
  }

  const resolvedChapters = (chapters ?? [])
    .map((chapter) => ({
      chapter,
      startIndex: milestones.findIndex((m) => m.id === chapter.startMilestoneId),
    }))
    .filter((entry) => entry.startIndex >= 0)
    .sort((a, b) => a.startIndex - b.startIndex);

  if (resolvedChapters.length === 0) {
    const batches: TimelineBatch[] = [];
    for (let start = 0; start < milestones.length; start += size) {
      const chunk = milestones.slice(start, start + size);
      const rangeLabel = formatBatchRangeLabel(chunk);
      batches.push({
        index: batches.length,
        id: `batch-${batches.length + 1}`,
        label: rangeLabel,
        rangeLabel,
        startIndex: start,
        endIndex: start + chunk.length - 1,
        milestones: chunk,
      });
    }
    return batches;
  }

  const segments: {
    id: string;
    label?: string;
    startIndex: number;
    endIndex: number;
  }[] = [];

  if (resolvedChapters[0].startIndex > 0) {
    segments.push({
      id: "batch-intro",
      startIndex: 0,
      endIndex: resolvedChapters[0].startIndex - 1,
    });
  }

  for (let i = 0; i < resolvedChapters.length; i++) {
    const startIndex = resolvedChapters[i].startIndex;
    const endIndex =
      i + 1 < resolvedChapters.length
        ? resolvedChapters[i + 1].startIndex - 1
        : milestones.length - 1;
    if (endIndex >= startIndex) {
      segments.push({
        id: resolvedChapters[i].chapter.id,
        label: resolvedChapters[i].chapter.label,
        startIndex,
        endIndex,
      });
    }
  }

  const batches: TimelineBatch[] = [];
  for (const segment of segments) {
    const slice = milestones.slice(segment.startIndex, segment.endIndex + 1);
    const totalParts = Math.ceil(slice.length / size);
    for (let part = 0; part < totalParts; part++) {
      const offset = part * size;
      const chunk = slice.slice(offset, offset + size);
      const rangeLabel = formatBatchRangeLabel(chunk);
      const label = segment.label
        ? totalParts === 1
          ? segment.label
          : `${segment.label} (${part + 1}/${totalParts})`
        : rangeLabel;
      batches.push({
        index: batches.length,
        id: totalParts === 1 ? segment.id : `${segment.id}-${part + 1}`,
        label,
        rangeLabel,
        startIndex: segment.startIndex + offset,
        endIndex: segment.startIndex + offset + chunk.length - 1,
        milestones: chunk,
      });
    }
  }
  return batches;
}

export function findBatchIndexForMilestone(
  batches: readonly TimelineBatch[],
  milestoneId?: string,
): number {
  if (!milestoneId || batches.length === 0) return 0;
  const idx = batches.findIndex((batch) =>
    batch.milestones.some((m) => m.id === milestoneId),
  );
  return idx >= 0 ? idx : 0;
}

/** The site registry validates explicit names; omission selects a shared preset. */
export function timelineAppearance({
  scene = DEFAULT_TIMELINE_SCENE,
  marker = DEFAULT_TIMELINE_MARKER,
}: TimelineAppearance = {}): Required<TimelineAppearance> {
  return { scene, marker };
}

export function isValidTimelineMonth(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isValidTimelineDate(value: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const monthFormat = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export function timelineMonth(value: string) {
  return monthFormat.format(new Date(value + "-01T00:00:00Z"));
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function timelineDate(date: string) {
  return dateFormat.format(new Date(date));
}

export function timelineCommitHref(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return undefined;
  }
}
