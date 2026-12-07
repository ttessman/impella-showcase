import type { Meta, StoryObj } from "@storybook/react-vite";
import { MobilePreview } from "../../../components/UI/ContentStudio/MobilePreview";
import { studioPage } from "../../fixtures";
const meta = {
  title: "Sites/Impella/UI/ContentStudio/MobilePreview",
  component: MobilePreview,
  parameters: {
    siteId: "impella",
    componentPath:
      "sites/impella/components/UI/ContentStudio/MobilePreview.tsx",
  },
  args: { page: studioPage, compact: false },
} satisfies Meta<typeof MobilePreview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
