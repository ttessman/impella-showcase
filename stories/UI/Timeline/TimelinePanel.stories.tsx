import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../../../src/components/UI/Button/Button";
import { TimelinePanel } from "../../../src/components/UI/Timeline/TimelinePanel";
import "../../../src/components/UI/Timeline/Timeline.css";

const meta = {
  title: "Shared/UI/Timeline/TimelinePanel",
  component: TimelinePanel,
  parameters: {
    componentPath: "src/components/UI/Timeline/TimelinePanel.tsx",
  },
  decorators: [
    (Story) => (
      <div className="timeline-stage" style={{ maxWidth: 560 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TimelinePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Details: Story = {
  args: {
    "aria-label": "Read an entry",
    children: <p>Readers could open a journal entry from the index.</p>,
    actions: <Button variant="secondary">Next · Save a place</Button>,
  },
};

export const Welcome: Story = {
  args: {
    variant: "welcome",
    "aria-label": "Project introduction",
    children: (
      <>
        <h3>See how the field journal took shape</h3>
        <p>Follow the reader from its first entry to saved collections.</p>
      </>
    ),
    actions: <Button variant="secondary">Explore the project</Button>,
  },
};
