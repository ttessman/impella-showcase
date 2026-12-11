import { BundleRegistryContext } from "../../src/hooks/useBundleRegistry";
import type { BundleRegistry } from "../../src/hooks/useBundleRegistry";
import { TimelinePresetsContext } from "../../src/hooks/useTimelinePresets";
import type { SiteTimelinePresets } from "../../src/hooks/useTimelinePresets";
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { TooltipProvider } from "../../src/components/UI/Tooltip/TooltipProvider";
import "./PreviewFrame.css";
const emptyRegistry: BundleRegistry = {};
export function PreviewFrame({
  theme,
  site,
  bundles = emptyRegistry,
  timelinePresets,
  mobileEdgeToEdge = false,
  children,
}: {
  theme: string;
  site: string;
  bundles?: BundleRegistry;
  timelinePresets?: SiteTimelinePresets;
  mobileEdgeToEdge?: boolean;
  children: ReactNode;
}) {
  const presets = useMemo(
    () => ({
      scenes: timelinePresets?.scenes ?? {},
      markers: timelinePresets?.markers ?? {},
    }),
    [timelinePresets],
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.site = site;
  }, [theme, site]);
  return (
    <BundleRegistryContext.Provider value={bundles}>
      <TimelinePresetsContext.Provider value={presets}>
        <TooltipProvider delayDuration={250}>
          <div
            data-story-canvas
            data-mobile-edge-to-edge={mobileEdgeToEdge || undefined}
          >
            {children}
          </div>
        </TooltipProvider>
      </TimelinePresetsContext.Provider>
    </BundleRegistryContext.Provider>
  );
}
