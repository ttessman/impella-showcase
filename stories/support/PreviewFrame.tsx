import { BundleRegistryContext } from "../../src/hooks/useBundleRegistry";
import type { BundleRegistry } from "../../src/hooks/useBundleRegistry";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { TooltipProvider } from "../../src/components/UI/Tooltip/TooltipProvider";
const emptyRegistry: BundleRegistry = {};
export function PreviewFrame({
  theme,
  site,
  bundles = emptyRegistry,
  children,
}: {
  theme: string;
  site: string;
  bundles?: BundleRegistry;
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
          style={{
            padding: "var(--space-6)",
            minHeight: "100vh",
            color: "var(--text)",
            background: "var(--page)",
          }}
        >
          {children}
        </div>
      </TooltipProvider>
    </BundleRegistryContext.Provider>
  );
}
