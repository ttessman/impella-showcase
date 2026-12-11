import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties } from "react";
import { ScrubberScene } from "../../../src/components/UI/Timeline/ScrubberScene";
import "../../../src/components/UI/Timeline/Timeline.css";
import { assetUrl } from "../../../src/utils/assets";
import { archiveTimeline, journalTimeline } from "../../support/timeline";

const backdropPositions = {
  center: "center",
  top: "center top",
  bottom: "center bottom",
  left: "left center",
  right: "right center",
} as const;

const meta = {
  title: "Shared/UI/Timeline/ScrubberScene",
  component: ScrubberScene,
  parameters: {
    componentPath: "src/components/UI/Timeline/ScrubberScene.tsx",
  },
  decorators: [
    (Story, context) => {
      const backdrop = context.args.backdrop;
      const backdropStyle = {
        "--timeline-scrubber-height": "0px",
        "--timeline-panorama": backdrop?.src
          ? `url("${new URL(assetUrl(backdrop.src), document.baseURI).href}")`
          : "none",
        "--timeline-backdrop-position": backdrop?.position
          ? backdropPositions[backdrop.position]
          : "center",
      } as CSSProperties;
      return (
        <div className="timeline-stage" style={backdropStyle}>
          <div className="timeline-canvas">
            <Story />
          </div>
        </div>
      );
    },
  ],
  args: {
    milestones: journalTimeline.milestones,
    position: { phase: "overview" },
    reducedMotion: false,
    onSelect: () => {},
    onArrive: () => {},
  },
} satisfies Meta<typeof ScrubberScene>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithBackdrop: Story = {
  args: {
    milestones: archiveTimeline.milestones,
    position: {
      phase: "inspecting",
      milestoneId: archiveTimeline.milestones[0].id,
    },
    backdrop: {
      src: "/assets/shared/demo/field-notes.svg",
      position: "bottom",
    },
  },
};
