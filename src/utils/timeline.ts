import type { TimelineAppearance } from "../components/UI/Timeline/Timeline";

/** The site registry validates explicit names; omission selects a shared preset. */
export function timelineAppearance({
  scene = "ridge",
  marker = "diamond",
}: TimelineAppearance = {}): Required<TimelineAppearance> {
  return { scene, marker };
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
