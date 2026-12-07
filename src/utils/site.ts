import type { BundleRegistry } from "../hooks/useBundleRegistry";
import type { BundleName } from "../components/CMS/renderers/ContentViewRender";
import { sharedBundleNames } from "../components/CMS/renderers/BundleRender";
import { parseDocument, walkContent } from "./document";

export type SiteDefinition = {
  id: string;
  basePath: string;
  page: unknown;
  bundles: BundleRegistry;
  favicon: string;
  themeColor: string;
};

/** The JSON vocabulary stays validated; each build explicitly enables its adapters. */
export function parseSiteDocument(site: SiteDefinition) {
  for (const name of Object.keys(site.bundles)) {
    if (sharedBundleNames.has(name as BundleName))
      throw Error(
        `${site.id}: site bundles cannot replace shared bundle ${name}`,
      );
  }
  const page = parseDocument(site.page);
  walkContent(page, (node) => {
    if (!sharedBundleNames.has(node.bundle) && !site.bundles[node.bundle])
      throw Error(`${site.id}: bundle ${node.bundle} is not enabled`);
    const sources =
      node.bundle === "media"
        ? [node.metadata.src]
        : node.bundle === "hero" && node.metadata.background
          ? [node.metadata.background.src]
          : node.bundle === "button" &&
              node.metadata.href.startsWith("/assets/")
            ? [node.metadata.href]
            : [];
    for (const src of sources) {
      if (
        !src.startsWith("/assets/shared/") &&
        !src.startsWith(`/assets/sites/${site.id}/`)
      )
        throw Error(`${site.id}: asset belongs to another site: ${src}`);
    }
  });
  return page;
}
