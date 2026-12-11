import {
  BundleRegistryContext,
  useBundleRegistry,
} from "../../../hooks/useBundleRegistry";
import type { BundleRegistry } from "../../../hooks/useBundleRegistry";
import {
  TimelinePresetsContext,
  useTimelinePresets,
} from "../../../hooks/useTimelinePresets";
import type { SiteTimelinePresets } from "../../../hooks/useTimelinePresets";
import { useMemo } from "react";
import type { PageDocument } from "./ContentViewRender";
import { DocumentContext } from "../../../hooks/useDocument";
import { indexDocument } from "../../../utils/document";
import { BundleRender } from "./BundleRender";

/** Receives an already validated document; all derived state belongs to this document. */
export function DocumentRender({
  document,
  bundles,
  timelinePresets,
}: {
  document: PageDocument;
  bundles?: BundleRegistry;
  timelinePresets?: SiteTimelinePresets;
}) {
  const inherited = useBundleRegistry();
  const inheritedPresets = useTimelinePresets();
  const registry = useMemo(
    () => ({ ...inherited, ...bundles }),
    [inherited, bundles],
  );
  const presets = useMemo(
    () =>
      timelinePresets
        ? {
            scenes: { ...inheritedPresets.scenes, ...timelinePresets.scenes },
            markers: { ...inheritedPresets.markers, ...timelinePresets.markers },
          }
        : inheritedPresets,
    [inheritedPresets, timelinePresets],
  );
  const index = useMemo(() => indexDocument(document), [document]);
  return (
    <BundleRegistryContext.Provider value={registry}>
      <TimelinePresetsContext.Provider value={presets}>
        <DocumentContext.Provider value={index}>
          <BundleRender block={document} />
        </DocumentContext.Provider>
      </TimelinePresetsContext.Provider>
    </BundleRegistryContext.Provider>
  );
}

export type DocumentIndex = ReturnType<typeof indexDocument>;
