import type { Meta, StoryObj } from "@storybook/react-vite";
import { Timeline } from "../../../src/components/UI/Timeline/Timeline";
import { journalTimeline, archiveTimeline } from "../../support/timeline";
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
