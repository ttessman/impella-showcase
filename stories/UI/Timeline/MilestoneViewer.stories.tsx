import type { Meta, StoryObj } from "@storybook/react-vite";
import { MilestoneViewer } from "../../../src/components/UI/Timeline/MilestoneViewer";
import { journalTimeline, archiveTimeline } from "../../support/timeline";
const meta = {
  title: "Shared/UI/Timeline/MilestoneViewer",
  component: MilestoneViewer,
  parameters: {
    componentPath: "src/components/UI/Timeline/MilestoneViewer.tsx",
  },
  args: {
    milestone: archiveTimeline.milestones[0],
    sources: archiveTimeline.sources,
  },
} satisfies Meta<typeof MilestoneViewer>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const WithoutDetails: Story = {
  args: {
    milestone: journalTimeline.milestones[1],
    sources: journalTimeline.sources,
  },
};
