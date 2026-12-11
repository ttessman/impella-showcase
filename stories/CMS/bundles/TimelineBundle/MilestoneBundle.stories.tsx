import type { Meta, StoryObj } from "@storybook/react-vite";
import { CmsExample } from "../../../support/CmsExample";
import { nodeOf } from "../../../support/fixtures";

const meta = {
  title: "Shared/CMS/Bundles/Timeline/Milestone",
  component: CmsExample,
  parameters: {
    componentPath:
      "src/components/CMS/bundles/TimelineBundle/MilestoneBundle.tsx",
    docs: {
      description: {
        component:
          "MilestoneBundle: maps an authored milestone CMS node and its parent timeline sources into the shared MilestoneViewer base.",
      },
    },
  },
  args: { node: nodeOf("milestone"), renderer: "BundleRender" },
  render: (args) => <CmsExample key={JSON.stringify(args)} {...args} />,
} satisfies Meta<typeof CmsExample>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
