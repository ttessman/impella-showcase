import console from "node:console";
import { URL } from "node:url";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "vite";
import {
  root,
  siteSettings,
  registeredSites,
  copyAssets,
  parseArguments,
} from "../tooling/sites.mjs";

function run(script, env = process.env) {
  const result = spawnSync("npm", ["run", script], { stdio: "inherit", env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const options = parseArguments(process.argv.slice(2));
if (options.rest.length)
  throw Error(`Unknown build arguments: ${options.rest.join(" ")}`);
const buildAll = options.all || !options.site;
const sites = buildAll
  ? await registeredSites()
  : [await siteSettings(options.site)];
if (sites.length > 1 && process.env.SITE_URL)
  throw Error(
    "Use SITE_ORIGIN or per-site url settings when building multiple sites",
  );
run("typecheck");
// A complete rebuild drops obsolete generated routes/assets; selected builds preserve siblings.
if (buildAll) await rm(resolve(root, "dist"), { recursive: true, force: true });
for (const site of sites) {
  process.env.SITE_ID = site.id;
  console.log(`\nBuilding ${site.id} → ${site.output} (${site.basePath})`);
  // Reset only this site's output. Sibling packages remain intact.
  await build({
    build: { outDir: resolve(root, site.output), emptyOutDir: true },
  });
  await copyAssets(site, resolve(root, site.output));
  const result = spawnSync(process.execPath, ["scripts/prerender.mjs"], {
    stdio: "inherit",
    env: {
      ...process.env,
      SITE_OUTPUT: site.output,
      SITE_URL:
        site.url ??
        (process.env.SITE_ORIGIN
          ? new URL(site.basePath, process.env.SITE_ORIGIN).href
          : process.env.SITE_URL),
    },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
if (process.env.STORYBOOK_ENABLED !== "false") {
  run("verify:stories");
  run("build:storybook");
  const result = spawnSync(
    process.execPath,
    ["scripts/package-storybook.mjs"],
    { stdio: "inherit" },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}
// Convenience redirect only; sites are independently deployable folder packages.
await mkdir(resolve(root, "dist"), { recursive: true });
const available = await registeredSites();
const built = [];
for (const site of available) {
  try {
    await readFile(resolve(root, site.output, "index.html"));
    built.push(site);
  } catch {
    /* Not built yet. */
  }
}
if (built[0])
  await writeFile(
    resolve(root, "dist/index.html"),
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${built[0].basePath}"><title>Showcases</title><a href="${built[0].basePath}">Open showcase</a></html>`,
  );
