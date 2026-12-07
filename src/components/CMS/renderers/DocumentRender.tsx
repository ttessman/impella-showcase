import {
  BundleRegistryContext,
  useBundleRegistry,
} from "../../../hooks/useBundleRegistry";
import type { BundleRegistry } from "../../../hooks/useBundleRegistry";
import { useMemo } from "react";
import type { PageDocument } from "./ContentViewRender";
import { DocumentContext } from "../../../hooks/useDocument";
import { indexDocument } from "../../../utils/document";
import { BundleRender } from "./BundleRender";

/** Receives an already validated document; all derived state belongs to this document. */
export function DocumentRender({
  document,
  bundles,
}: {
  document: PageDocument;
  bundles?: BundleRegistry;
}) {
  const inherited = useBundleRegistry();
  const registry = useMemo(
    () => ({ ...inherited, ...bundles }),
    [inherited, bundles],
  );
  const index = useMemo(() => indexDocument(document), [document]);
  return (
    <BundleRegistryContext.Provider value={registry}>
      <DocumentContext.Provider value={index}>
        <BundleRender block={document} />
      </DocumentContext.Provider>
    </BundleRegistryContext.Provider>
  );
}

export type DocumentIndex = ReturnType<typeof indexDocument>;
