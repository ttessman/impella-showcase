import site from "../../sites/impella/site.config";
import { renderToStaticMarkup } from "react-dom/server";
import { DocumentRender } from "../../src/components/CMS/renderers/DocumentRender";
import { TooltipProvider } from "../../src/components/UI/Tooltip/TooltipProvider";
import { parseDocument } from "../../src/utils/document";
import type { SiteTimelinePresets } from "../../src/hooks/useTimelinePresets";

export function renderDocument(
  data: unknown,
  timelinePresets?: SiteTimelinePresets,
) {
  return renderToStaticMarkup(
    <TooltipProvider>
      <DocumentRender
        document={parseDocument(data, { timelinePresets })}
        bundles={site.bundles}
        timelinePresets={timelinePresets}
      />
    </TooltipProvider>,
  );
}
