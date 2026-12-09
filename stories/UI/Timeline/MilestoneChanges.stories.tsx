import type { Meta, StoryObj } from "@storybook/react-vite";
import { MilestoneChanges } from "../../../src/components/UI/Timeline/MilestoneChanges";
import { journalTimeline } from "../../support/timeline";

const meta = {
  title: "Shared/UI/Timeline/MilestoneChanges",
  component: MilestoneChanges,
  parameters: {
    componentPath: "src/components/UI/Timeline/MilestoneChanges.tsx",
  },
  args: {
    milestone: journalTimeline.milestones[0],
    sources: journalTimeline.sources,
  },
} satisfies Meta<typeof MilestoneChanges>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
