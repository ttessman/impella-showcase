import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import { root, registeredSites, copyAssets } from "../tooling/sites.mjs";
const output = resolve(root, ".storybook-public");
await rm(output, { recursive: true, force: true });
for (const site of await registeredSites()) await copyAssets(site, output);
