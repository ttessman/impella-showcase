import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChangeMatrix } from "../../../src/components/UI/Timeline/ChangeMatrix";
import { archiveTimeline } from "../../support/timeline";
const meta = {
  title: "Shared/UI/Timeline/ChangeMatrix",
  component: ChangeMatrix,
  parameters: { componentPath: "src/components/UI/Timeline/ChangeMatrix.tsx" },
  args: {
    evidence: archiveTimeline.milestones[0].evidence,
    sources: archiveTimeline.sources,
  },
} satisfies Meta<typeof ChangeMatrix>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
