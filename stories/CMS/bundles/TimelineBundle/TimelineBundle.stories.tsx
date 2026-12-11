import type { Meta, StoryObj } from "@storybook/react-vite";
import type { NodeOf } from "../../../../src/components/CMS/renderers/ContentViewRender";
import { TimelinePresetsContext } from "../../../../src/hooks/useTimelinePresets";
import fixtureSite from "../../../../tests/fixtures/site/site.config";
import "../../../../tests/fixtures/site/styles.css";
import { CmsExample } from "../../../support/CmsExample";
import { nodeOf } from "../../../support/fixtures";

const baseTimeline = nodeOf("timeline");

const longHistoryMilestones: NodeOf<"milestone">[] = Array.from(
  { length: 14 },
  (_, index) => {
    const number = index + 1;
    const year = number <= 12 ? 2023 : 2024;
    const month = String(((number - 1) % 12) + 1).padStart(2, "0");
    const period = `${year}-${month}`;
    const padded = String(number).padStart(2, "0");
    return {
      id: `long-stop-${padded}`,
      bundle: "milestone",
      metadata: {
        label: `Notebook ${padded}`,
        title: `Record field study ${padded}`,
        start: period,
        end: period,
        outcome: `Readers browsed synthetic field study ${padded} in the journal archive.`,
        evidence: [
          {
            id: `long-ev-${padded}`,
            source_id: number % 2 === 1 ? "reader" : "catalog",
            date: `${period}-15`,
            summary: `Index entry ${padded} for the journal reader.`,
            personal_contribution: number % 3 === 1,
          },
        ],
      },
      content: [],
    };
  },
);

const fixturePresets = {
  scenes: fixtureSite.timelinePresets?.scenes ?? {},
  markers: fixtureSite.timelinePresets?.markers ?? {},
};

const meta = {
  title: "Shared/CMS/Bundles/Timeline",
  component: CmsExample,
  parameters: {
    componentPath: "src/components/CMS/bundles/TimelineBundle/TimelineBundle.tsx",
    docs: {
      description: {
        component:
          "TimelineBundle: maps authored timeline and milestone CMS nodes into the shared Timeline base with validated presets and document context.",
      },
    },
  },
  args: { node: nodeOf("timeline"), renderer: "BundleRender" },
  render: (args) => <CmsExample key={JSON.stringify(args)} {...args} />,
} satisfies Meta<typeof CmsExample>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};

export const ScrubberPreset: Story = {
  args: {
    node: {
      ...baseTimeline,
      metadata: {
        ...baseTimeline.metadata,
        scene: "scrubber",
        backdrop: {
          src: "/assets/shared/demo/field-notes.svg",
          position: "bottom",
        },
        labels: {
          section_label: "Build log",
          return_label: "Return to build log",
          intro_title: "Follow the journal build",
          intro_prompt: "Choose a stop along the scrubber to read its notes.",
          explore_cta: "Open build log",
        },
      },
    },
  },
};

export const LongHistoryWithChapters: Story = {
  args: {
    node: {
      ...baseTimeline,
      metadata: {
        ...baseTimeline.metadata,
        title: "Long journal archive",
        project_label: "Field Archive",
        scene: "scrubber",
        page_size: 10,
        chapters: [
          {
            id: "chapter-early",
            label: "Early sketches",
            start_milestone_id: "long-stop-01",
          },
          {
            id: "chapter-archive",
            label: "Archive & search",
            start_milestone_id: "long-stop-09",
          },
        ],
      },
      content: longHistoryMilestones,
    },
  },
};

export const CustomThemeRecipe: Story = {
  parameters: { siteId: "fixture" },
  decorators: [
    (Story) => (
      <TimelinePresetsContext.Provider value={fixturePresets}>
        <div data-site="fixture">
          <Story />
        </div>
      </TimelinePresetsContext.Provider>
    ),
  ],
  args: {
    node: {
      ...baseTimeline,
      metadata: {
        ...baseTimeline.metadata,
        scene: "field-track",
        marker: "beacon",
        backdrop: {
          src: "/assets/shared/demo/field-notes.svg",
          position: "bottom",
        },
        labels: {
          section_label: "Field log",
          return_label: "Return to field log",
          explore_cta: "Open field log",
        },
      },
    },
  },
};
