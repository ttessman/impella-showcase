import type { Preview } from "@storybook/react-vite";
import { PreviewFrame } from "../stories/support/PreviewFrame";
import "../src/styles/index.css";
import type { SiteDefinition } from "../src/utils/site";
const sites = Object.values(
  import.meta.glob<SiteDefinition>("../sites/*/site.config.ts", {
    eager: true,
    import: "default",
  }),
);
import.meta.glob("../sites/*/styles.css", { eager: true });
const preview: Preview = {
  tags: ["autodocs"],
  globalTypes: {
    theme: {
      description: "Component theme",
      toolbar: {
        icon: "circlehollow",
        items: ["light", "dark"],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "light" },
  decorators: [
    (Story, context) => {
      const site = sites.find((site) => site.id === context.parameters.siteId);
      return (
        <PreviewFrame
          theme={context.globals.theme}
          site={site?.id ?? "shared"}
          bundles={site?.bundles}
          timelinePresets={site?.timelinePresets}
          mobileEdgeToEdge={context.parameters.mobileEdgeToEdge === true}
        >
          <Story />
        </PreviewFrame>
      );
    },
  ],
  parameters: {
    layout: "fullscreen",
    options: {
      storySort: {
        order: [
          "Shared",
          [
            "UI",
            [
              "Accordion",
              ["Docs", "Default", "ReferencesAccordion"],
              "Button",
              [
                "Docs",
                "Default",
                "Primary",
                "Text",
                "Small",
                "Large",
                "Disabled",
                "Navigation",
                "External Navigation",
                "IconButton",
              ],
              "Dialog",
              [
                "Docs",
                "Default",
                "Small",
                "Large",
                "ImageDialog",
                "ReaderDialog",
                "ChecklistDialog",
              ],
              "*",
            ],
            "CMS",
            ["Bundles", "Renderers"],
          ],
          "Sites",
          ["*", ["UI", "CMS"]],
        ],
      },
    },
    controls: { expanded: true },
    a11y: { test: "todo" },
  },
};
export default preview;
