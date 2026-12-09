import type { Meta, StoryObj } from "@storybook/react-vite";
import { Timeline } from "../../../../../src/components/UI/Timeline/Timeline";
import history from "./history.json";

const meta = {
  title: "Sites/Impella/UI/Timeline",
  component: Timeline,
  parameters: {
    componentPath: "src/components/UI/Timeline/Timeline.tsx",
    siteId: "impella",
    mobileEdgeToEdge: true,
  },
  args: history,
} satisfies Meta<typeof Timeline>;
export default meta;
export const ProjectHistory: StoryObj<typeof meta> = {
  parameters: {
    docs: {
      description: {
        story: "The native repository runs from its first commit in June 2022 to the 3.3.2 release merge in April 2023. The opening diamond pulses twice. Its cue and the introductory line retire after the first milestone visit. Switch the Storybook theme to view the ridge by day or night. Next follows the ridge to the next stop. In the footer, hover over the ticks or use the arrow keys to preview a milestone and its date. Click, tap or press Enter to visit. Later stops follow the trail forward. Earlier stops fade into view. Teal rings mark credited changes. Focus a date in the detail panel to highlight its ring. Drag the map to pan it. Ctrl-drag orbits an inspected milestone. The info button shows map shortcuts for the current view. During travel, Escape cancels the move. At a marker, Escape closes its details. Clicking between ruler stops eases the highlight onto the nearest milestone. Back to start revisits the first milestone.",
      },
    },
  },
};

export const ChangesSidePeek: StoryObj<typeof meta> = {
  args: { desktopChanges: "peek" },
};

export const SignInToHandoff: StoryObj<typeof meta> = {
  args: {
    milestones: history.milestones.filter(
      (m) => m.id === "access" || m.id === "handoff",
    ),
  },
};
