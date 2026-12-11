import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { Milestone } from "../../../src/components/UI/Timeline/Timeline";
import { TimelineBatchNav } from "../../../src/components/UI/Timeline/TimelineBatchNav";
import {
  computeTimelineBatches,
  type TimelineBatch,
  type TimelineChapter,
} from "../../../src/utils/timeline";
import "../../../src/components/UI/Timeline/Timeline.css";

const fictionalMilestones: Milestone[] = Array.from({ length: 24 }, (_, index) => {
  const number = index + 1;
  const year = 2024 + Math.floor(index / 12);
  const month = String((index % 12) + 1).padStart(2, "0");
  const ym = `${year}-${month}`;
  return {
    id: `m-${String(number).padStart(2, "0")}`,
    title: `Milestone ${String(number).padStart(2, "0")}`,
    label: `Stop ${String(number).padStart(2, "0")}`,
    start: ym,
    end: ym,
    outcome: `Completed fictional milestone ${number}.`,
    evidence: [],
  };
});

const fictionalChapters: TimelineChapter[] = [
  { id: "phase-1", label: "Phase 1 · Foundations", startMilestoneId: "m-01" },
  { id: "phase-2", label: "Phase 2 · Expansion", startMilestoneId: "m-09" },
  { id: "phase-3", label: "Phase 3 · Polish", startMilestoneId: "m-17" },
];

const chapterBatches = computeTimelineBatches(
  fictionalMilestones,
  10,
  fictionalChapters,
);

const dateWindowBatches = computeTimelineBatches(fictionalMilestones, 10);

function BatchNavExample({
  batches,
  initialIndex = 0,
}: {
  batches: readonly TimelineBatch[];
  initialIndex?: number;
}) {
  const [activeBatchIndex, setActiveBatchIndex] = useState(initialIndex);
  return (
    <div className="timeline-stage" style={{ maxWidth: 560, paddingBlock: 24 }}>
      <div className="timeline-scrubber">
        <TimelineBatchNav
          batches={batches}
          activeBatchIndex={activeBatchIndex}
          onSelectBatch={setActiveBatchIndex}
        />
      </div>
    </div>
  );
}

const meta = {
  title: "Shared/UI/Timeline/TimelineBatchNav",
  component: TimelineBatchNav,
  parameters: {
    componentPath: "src/components/UI/Timeline/TimelineBatchNav.tsx",
  },
  args: {
    batches: chapterBatches,
    activeBatchIndex: 0,
    onSelectBatch: () => {},
  },
  render: (args) => <BatchNavExample batches={args.batches} initialIndex={args.activeBatchIndex} />,
} satisfies Meta<typeof TimelineBatchNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const DateWindows: Story = {
  args: {
    batches: dateWindowBatches,
    activeBatchIndex: 1,
  },
};
