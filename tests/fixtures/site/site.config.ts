import settings from "./site.json" with { type: "json" };
import page from "./page.json" with { type: "json" };
import type { SiteDefinition } from "../../../src/utils/site";
export default { ...settings, page, bundles: {} } satisfies SiteDefinition;
