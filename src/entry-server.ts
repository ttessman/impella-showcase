import { createElement, StrictMode } from "react";
import { renderToString } from "react-dom/server";
import App from "./app/App";
import { site, pageIndex } from "./app/site";
import {
  buildMetadata as metadata,
  buildAgentIndex as agentIndex,
  buildReaderText as readerText,
} from "./utils/siteMetadata";
export { resolveSiteUrl } from "./utils/siteMetadata";
export const buildMetadata = (url?: string) =>
  metadata(url, pageIndex, site.themeColor);
export const buildReaderText = () => readerText(pageIndex);
export const buildAgentIndex = () => agentIndex(pageIndex);

export function renderPage() {
  return renderToString(createElement(StrictMode, null, createElement(App)));
}

export function buildAssetPaths() {
  const paths = new Set<string>([site.favicon]);
  for (const node of pageIndex.nodes.values()) {
    if (node.bundle === "media") paths.add(node.metadata.src);
    if (node.bundle === "hero" && node.metadata.background)
      paths.add(node.metadata.background.src);
    if (node.bundle === "timeline" && node.metadata.backdrop)
      paths.add(node.metadata.backdrop.src);
    if (node.bundle === "milestone" && node.metadata.media) {
      for (const item of node.metadata.media) paths.add(item.src);
    }
    if (node.bundle === "button" && node.metadata.href.startsWith("/assets/"))
      paths.add(node.metadata.href);
  }
  return [...paths];
}
