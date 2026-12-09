import type { Meta, StoryObj } from "@storybook/react-vite";
import { Timeline } from "../../../src/components/UI/Timeline/Timeline";
import { journalTimeline } from "../../support/timeline";

const meta = {
  title: "Shared/UI/Timeline/TimelineChangesControl",
  component: Timeline,
  parameters: {
    componentPath: "src/components/UI/Timeline/TimelineChangesControl.tsx",
  },
  args: journalTimeline,
} satisfies Meta<typeof Timeline>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
