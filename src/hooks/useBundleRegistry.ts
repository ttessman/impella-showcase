import { createContext, useContext } from "react";
import type { ComponentType } from "react";
import type {
  BundleName,
  NodeOf,
} from "../components/CMS/renderers/ContentViewRender";

export type BundleRegistry = {
  [B in BundleName]?: ComponentType<{ node: NodeOf<B> }>;
};
export const BundleRegistryContext = createContext<BundleRegistry>({});
export function useBundleRegistry() {
  return useContext(BundleRegistryContext);
}
