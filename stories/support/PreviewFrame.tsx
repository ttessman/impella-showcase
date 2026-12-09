import { BundleRegistryContext } from "../../src/hooks/useBundleRegistry";
import type { BundleRegistry } from "../../src/hooks/useBundleRegistry";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { TooltipProvider } from "../../src/components/UI/Tooltip/TooltipProvider";
import "./PreviewFrame.css";
const emptyRegistry: BundleRegistry = {};
export function PreviewFrame({
  theme,
  site,
  bundles = emptyRegistry,
  mobileEdgeToEdge = false,
  children,
}: {
  theme: string;
  site: string;
  bundles?: BundleRegistry;
  mobileEdgeToEdge?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.site = site;
  }, [theme, site]);
  return (
    <BundleRegistryContext.Provider value={bundles}>
      <TooltipProvider delayDuration={250}>
        <div
          data-story-canvas
          data-mobile-edge-to-edge={mobileEdgeToEdge || undefined}
        >
          {children}
        </div>
      </TooltipProvider>
    </BundleRegistryContext.Provider>
  );
}
