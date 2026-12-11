import type { BundleRegistry } from "../hooks/useBundleRegistry";
import type { SiteTimelinePresets } from "../hooks/useTimelinePresets";
import type { BundleName } from "../components/CMS/renderers/ContentViewRender";
import { sharedBundleNames } from "../components/CMS/renderers/BundleRender";
import { parseDocument, walkContent } from "./document";
import { sharedTimelineMarkers, sharedTimelineScenes } from "./timeline";

export type SiteDefinition = {
  id: string;
  basePath: string;
  page: unknown;
  bundles: BundleRegistry;
  timelinePresets?: SiteTimelinePresets;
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
  for (const [name, entry] of Object.entries(
    site.timelinePresets?.scenes ?? {},
  )) {
    if (sharedTimelineScenes.has(name))
      throw Error(
        `${site.id}: site timeline presets cannot replace shared scene ${name}`,
      );
    const valid =
      typeof entry === "function" ||
      (entry !== null &&
        typeof entry === "object" &&
        (entry.kind === "3d" || entry.kind === "html") &&
        typeof entry.component === "function");
    if (!valid)
      throw Error(`${site.id}: invalid timeline scene preset ${name}`);
  }
  for (const name of Object.keys(site.timelinePresets?.markers ?? {})) {
    if (sharedTimelineMarkers.has(name))
      throw Error(
        `${site.id}: site timeline presets cannot replace shared marker ${name}`,
      );
  }
  const page = parseDocument(site.page, {
    timelinePresets: site.timelinePresets,
  });
  walkContent(page, (node) => {
    if (!sharedBundleNames.has(node.bundle) && !site.bundles[node.bundle])
      throw Error(`${site.id}: bundle ${node.bundle} is not enabled`);
    const sources =
      node.bundle === "media"
        ? [node.metadata.src]
        : node.bundle === "hero" && node.metadata.background
          ? [node.metadata.background.src]
          : node.bundle === "timeline" && node.metadata.backdrop
            ? [node.metadata.backdrop.src]
            : node.bundle === "milestone" && node.metadata.media?.length
              ? node.metadata.media.map((item) => item.src)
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
