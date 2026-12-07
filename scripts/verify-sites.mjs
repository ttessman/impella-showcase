import assert from "node:assert/strict";
import console from "node:console";
import { readFile, readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "vite";
import {
  root,
  registeredSites,
  siteSettings,
  selectedAsset,
} from "../tooling/sites.mjs";

async function files(path) {
  const output = [];
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const child = resolve(path, entry.name);
    if (entry.isDirectory()) output.push(...(await files(child)));
    else output.push(child);
  }
  return output;
}
const settings = [...(await registeredSites()), await siteSettings("fixture")];
const server = await createServer({
  cacheDir: `${root}node_modules/.vite/verify-sites`,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
  logLevel: "error",
});
try {
  await server.ssrLoadModule("/stories/support/fixtures.tsx");
  const { parseSiteDocument } =
    await server.ssrLoadModule("/src/utils/site.ts");
  const { walkContent } = await server.ssrLoadModule("/src/utils/document.ts");
  for (const site of settings) {
    const { default: definition } = await server.ssrLoadModule(
      `/${site.directory}/site.config.ts`,
    );
    const page = parseSiteDocument(definition);
    const sources = [site.favicon];
    walkContent(page, (node) => {
      if (node.bundle === "media") sources.push(node.metadata.src);
      if (node.bundle === "hero" && node.metadata.background)
        sources.push(node.metadata.background.src);
      if (node.bundle === "button" && node.metadata.href.startsWith("/assets/"))
        sources.push(node.metadata.href);
    });
    for (const src of sources) {
      const file = selectedAsset(site, src);
      assert(file, `${site.id}: unselected asset ${src}`);
      assert((await stat(file)).isFile());
    }
    if (site.id === "impella") {
      assert.throws(
        () => parseSiteDocument({ ...definition, bundles: {} }),
        /not enabled/,
      );
      const crossed = JSON.parse(JSON.stringify(definition.page));
      walkContent(crossed, (node) => {
        if (node.bundle === "media")
          node.metadata.src = "/assets/sites/other/private.png";
        if (node.bundle === "button" && node.metadata.action === "image")
          node.metadata.href = "/assets/sites/other/private.png";
      });
      assert.throws(
        () => parseSiteDocument({ ...definition, page: crossed }),
        /another site/,
      );
      assert.throws(
        () =>
          parseSiteDocument({ ...definition, bundles: { page: () => null } }),
        /cannot replace/,
      );
    }
    assert.equal(
      selectedAsset(site, "/assets/sites/other/image.png"),
      undefined,
    );
    assert.equal(
      selectedAsset(site, "/assets/shared/../sites/other/image.png"),
      undefined,
    );
    assert.equal(
      selectedAsset(site, "/assets/shared/../../../../secret"),
      undefined,
    );
    const output = resolve(root, site.output);
    const builtFiles = await files(output);
    for (const file of builtFiles.filter((path) =>
      path.includes("/assets/sites/"),
    ))
      assert(
        file.includes(`/assets/sites/${site.id}/`),
        `${site.id}: foreign asset ${file}`,
      );
    const html = await readFile(resolve(output, "index.html"), "utf8");
    assert(html.includes(`data-site="${site.id}"`));
    assert(html.includes(page.metadata.identity.title));
    if (site.id === "fixture") {
      const scripts = await Promise.all(
        builtFiles
          .filter((path) => path.endsWith(".js"))
          .map((path) => readFile(path, "utf8")),
      );
      assert(
        !scripts.join("\n").includes("Reset layout"),
        "Fixture includes Content Studio code",
      );
      const styles = await Promise.all(
        builtFiles
          .filter((path) => path.endsWith(".css"))
          .map((path) => readFile(path, "utf8")),
      );
      assert(
        !styles.join("\n").includes(".studio-toolbar"),
        "Fixture includes Content Studio CSS",
      );
      assert(!html.includes("Impella"));
    }
  }
  console.log(
    `Site validation and package isolation verified for ${settings.length} sites, including the test-only fixture.`,
  );
} finally {
  await server.close();
}
