import type { Meta, StoryObj } from "@storybook/react-vite";
import { CmsExample } from "../../../../../../stories/support/CmsExample";
import site from "../../../../site.config";
import {
  parseDocument,
  indexDocument,
} from "../../../../../../src/utils/document";
const host = parseDocument(site.page);
const studio = [...indexDocument(host).nodes.values()].find(
  (node) => node.bundle === "content_studio",
)!;
const meta = {
  title: "Sites/Impella/CMS/Bundles/ContentStudio",
  component: CmsExample,
  parameters: {
    siteId: "impella",
    componentPath:
      "sites/impella/components/CMS/bundles/ContentStudioBundle/ContentStudioBundle.tsx",
    docs: {
      description: {
        component:
          "ContentStudioBundle: the real CMS renderer with editable, validated JSON and document context. Open Edit example JSON in the canvas, or use the node control.",
      },
    },
  },
  args: { node: studio, host, renderer: "BundleRender" },
  render: (args) => <CmsExample key={JSON.stringify(args)} {...args} />,
} satisfies Meta<typeof CmsExample>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
