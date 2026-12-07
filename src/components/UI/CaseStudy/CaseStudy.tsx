import { DocumentRender } from "../../CMS/renderers/DocumentRender";
import type { ComponentProps } from "react";
/** Reusable case-study composition; the application supplies the selected document. */
export function CaseStudy(props: ComponentProps<typeof DocumentRender>) {
  return <DocumentRender {...props} />;
}
