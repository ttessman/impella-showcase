import type { Meta, StoryObj } from "@storybook/react-vite";
import { Timeline } from "../../../src/components/UI/Timeline/Timeline";
import type { Milestone } from "../../../src/components/UI/Timeline/Timeline";
import type { TimelineChapter } from "../../../src/utils/timeline";
import { journalTimeline, archiveTimeline } from "../../support/timeline";

const longHistoryMilestones: Milestone[] = Array.from(
  { length: 24 },
  (_, index) => {
    const number = index + 1;
    const padded = String(number).padStart(2, "0");
    const year = 2024 + Math.floor(index / 12);
    const month = String((index % 12) + 1).padStart(2, "0");
    const date = `${year}-${month}`;
    return {
      id: `m-${padded}`,
      label: `Stop ${padded}`,
      title: `Milestone ${padded}`,
      start: date,
      end: date,
      outcome: `Summary for milestone ${number}.`,
      evidence: [],
    };
  },
);

const longHistoryChapters: TimelineChapter[] = [
  { id: "phase-1", label: "Phase 1 · Foundations", startMilestoneId: "m-01" },
  { id: "phase-2", label: "Phase 2 · Expansion", startMilestoneId: "m-09" },
  { id: "phase-3", label: "Phase 3 · Polish", startMilestoneId: "m-17" },
];

const meta = {
  title: "Shared/UI/Timeline",
  component: Timeline,
  parameters: { componentPath: "src/components/UI/Timeline/Timeline.tsx" },
  args: journalTimeline,
} satisfies Meta<typeof Timeline>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const SingleWithTwoSources: Story = { args: archiveTimeline };
export const Empty: Story = { args: { milestones: [] } };
export const Scrubber: Story = {
  args: { ...journalTimeline, scene: "scrubber" },
};
export const CustomLabelsAndBackdrop: Story = {
  args: {
    ...archiveTimeline,
    scene: "scrubber",
    backdrop: {
      src: "/assets/shared/demo/field-notes.svg",
      position: "bottom",
    },
    labels: {
      section_label: "Build log",
      return_label: "Return to build log",
      intro_title: "Journal milestones",
      intro_prompt: "Pick a stop to read its notes.",
      explore_cta: "Open build log",
      contribution_heading: "Personal scope",
      change_singular: "entry",
      change_plural: "entries",
      personal_change_singular: "Authored entry",
      personal_change_plural: "Authored entries",
      back_to_start: "Restart log",
      empty_message: "Nothing recorded.",
    },
  },
};
export const LongHistory: Story = {
  args: {
    title: "Long project history",
    sources: journalTimeline.sources,
    milestones: longHistoryMilestones,
    chapters: longHistoryChapters,
    scene: "scrubber",
    pageSize: 25,
  },
};
export const LongHistoryPaged: Story = {
  args: {
    title: "Long project history",
    sources: journalTimeline.sources,
    milestones: longHistoryMilestones,
    chapters: longHistoryChapters,
    scene: "scrubber",
    pageSize: 10,
  },
};
export const WithVisualEvidence: Story = {
  args: {
    ...archiveTimeline,
    scene: "scrubber",
    milestones: [
      {
        ...archiveTimeline.milestones[0],
        media: [
          {
            id: "story-media-desktop",
            src: "/assets/shared/demo/field-notes.svg",
            alt: "Fictional desktop layout showing collection search results.",
            title: "Desktop layout",
            width: 800,
            height: 500,
            caption: "Sample desktop composition built from shared demo illustrations.",
            device: "desktop",
            captureScope: "representative",
            dialogSize: "large",
          },
          {
            id: "story-media-mobile",
            src: "/assets/shared/demo/studio-notes.svg",
            alt: "Fictional mobile layout showing compact collection filtering.",
            title: "Mobile layout",
            width: 390,
            height: 844,
            caption: "Sample mobile view paired in the same milestone gallery.",
            device: "mobile",
            captureScope: "current",
            dialogSize: "small",
          },
          {
            id: "story-media-backdrop",
            src: "/assets/shared/timeline/alpine-horizon.jpg",
            alt: "Shared mountain ridge horizon texture.",
            title: "Terrain backdrop",
            width: 1200,
            height: 675,
            device: "none",
            captureScope: "representative",
          },
        ],
      },
    ],
  },
};
