import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";
import { useState } from "react";
import { Button } from "../../../src/components/UI/Button/Button";
import type { MilestoneMedia } from "../../../src/components/UI/Timeline/Timeline";
import { TimelineMediaLightbox } from "../../../src/components/UI/Timeline/TimelineMediaLightbox";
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

type ExampleArgs = Omit<
  ComponentProps<typeof TimelineMediaLightbox>,
  "open" | "activeMediaId" | "onClose" | "onSelectMedia" | "onStepMedia"
> & {
  initialMediaId?: string;
};

function LightboxExample({ initialMediaId, ...args }: ExampleArgs) {
  const [open, setOpen] = useState(false);
  const [activeMediaId, setActiveMediaId] = useState(
    initialMediaId ?? args.items[0]?.id,
  );

  const handleStep = (direction: "previous" | "next") => {
    if (args.items.length <= 1) return;
    const currentIndex = args.items.findIndex(
      (item) => item.id === activeMediaId,
    );
    const index = currentIndex >= 0 ? currentIndex : 0;
    const delta = direction === "next" ? 1 : -1;
    const nextIndex = (index + delta + args.items.length) % args.items.length;
    setActiveMediaId(args.items[nextIndex].id);
  };

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Open visual evidence
      </Button>
      <TimelineMediaLightbox
        {...args}
        open={open}
        activeMediaId={activeMediaId}
        onClose={() => setOpen(false)}
        onSelectMedia={(id) => setActiveMediaId(id)}
        onStepMedia={handleStep}
      />
    </>
  );
}

const meta = {
  title: "Shared/UI/Timeline/TimelineMediaLightbox",
  component: LightboxExample,
  parameters: {
    componentPath: "src/components/UI/Timeline/TimelineMediaLightbox.tsx",
  },
  args: {
    milestoneTitle: "Read an entry",
    items: sampleMedia,
    initialMediaId: "ridge-horizon",
  },
  render: (args) => <LightboxExample {...args} />,
} satisfies Meta<ExampleArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SingleItem: Story = {
  args: {
    items: [sampleMedia[1]],
    initialMediaId: "field-notes-sheet",
  },
};

export const CarouselPeek: Story = {
  args: {
    items: [
      ...sampleMedia,
      { ...sampleMedia[0], id: "ridge-horizon-2", title: "Secondary overview crop" },
      { ...sampleMedia[1], id: "field-notes-sheet-2", title: "Annotated field sketch" },
      { ...sampleMedia[2], id: "studio-notes-diagram-2", title: "Reader layout diagram" },
    ],
    initialMediaId: "ridge-horizon",
  },
};
