import type { Meta, StoryObj } from "@storybook/react-vite";
import type { MilestoneMedia } from "../../../src/components/UI/Timeline/Timeline";
import { MilestoneMediaGallery } from "../../../src/components/UI/Timeline/MilestoneMediaGallery";
import "../../../src/components/UI/Timeline/Timeline.css";

const sampleMedia: readonly MilestoneMedia[] = [
  {
    id: "ridge-horizon",
    src: "/assets/shared/timeline/alpine-horizon.jpg",
    alt: "Panoramic ridge view over an alpine valley.",
    title: "Panorama stage capture",
    width: 2172,
    height: 724,
    caption: "Wide backdrop showing the overview trail layout.",
    device: "desktop",
    captureScope: "stage",
    evidenceId: "entry-route",
  },
  {
    id: "field-notes-sheet",
    src: "/assets/shared/demo/field-notes.svg",
    alt: "Field notes illustration showing mountain contours.",
    title: "Field journal sketch",
    width: 800,
    height: 480,
    caption: "Representative field sketch captured during entry review.",
    device: "mobile",
    captureScope: "representative",
  },
  {
    id: "studio-notes-diagram",
    src: "/assets/shared/demo/studio-notes.svg",
    alt: "Diagram representing structured study notes.",
    title: "Entry structure diagram",
    width: 800,
    height: 480,
    caption: "Current layout blueprint for the collection reader.",
    device: "document",
    captureScope: "current",
  },
];

const meta = {
  title: "Shared/UI/Timeline/MilestoneMediaGallery",
  component: MilestoneMediaGallery,
  parameters: {
    componentPath: "src/components/UI/Timeline/MilestoneMediaGallery.tsx",
  },
  args: {
    media: sampleMedia,
    onOpenMedia: () => {},
  },
  decorators: [
    (Story) => (
      <div
        className="timeline-surface timeline-inspector"
        style={{ maxWidth: 460, padding: 20 }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MilestoneMediaGallery>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithActiveItemAndTopRule: Story = {
  args: {
    activeMediaId: "field-notes-sheet",
    showTopRule: true,
  },
};
