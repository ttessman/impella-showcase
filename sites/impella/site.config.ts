import settings from "./site.json" with { type: "json" };
import page from "./page.json" with { type: "json" };
import { ContentStudioBundle } from "./components/CMS/bundles/ContentStudioBundle/ContentStudioBundle";
import type { SiteDefinition } from "../../src/utils/site";

export default {
  ...settings,
  page,
  bundles: { content_studio: ContentStudioBundle },
} satisfies SiteDefinition;
