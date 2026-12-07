import type { Meta, StoryObj } from "@storybook/react-vite";
import ContentStudio from "../../../components/UI/ContentStudio/ContentStudio";
const meta = {
  title: "Sites/Impella/UI/ContentStudio",
  component: ContentStudio,
  parameters: {
    siteId: "impella",
    componentPath:
      "sites/impella/components/UI/ContentStudio/ContentStudio.tsx",
  },
  args: {},
} satisfies Meta<typeof ContentStudio>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
