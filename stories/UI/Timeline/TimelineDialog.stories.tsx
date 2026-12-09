import type { Meta, StoryObj } from "@storybook/react-vite";
import { Timeline } from "../../../src/components/UI/Timeline/Timeline";
import { journalTimeline } from "../../support/timeline";

const meta = {
  title: "Shared/UI/Timeline/TimelineDialog",
  component: Timeline,
  parameters: {
    componentPath: "src/components/UI/Timeline/TimelineDialog.tsx",
  },
  args: journalTimeline,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 560 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Timeline>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
