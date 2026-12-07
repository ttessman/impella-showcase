import { readdir, readFile, stat, cp, mkdir } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";
import { URL, fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
const slug = /^[a-z][a-z0-9-]*$/;
export async function siteSettings(id = "impella") {
  if (!slug.test(id)) throw Error(`Invalid site ID: ${id}`);
  const directory = id === "fixture" ? "tests/fixtures/site" : `sites/${id}`;
  const settings = JSON.parse(
    await readFile(resolve(root, directory, "site.json"), "utf8"),
  );
  if (settings.id !== id || !/^\/[a-z][a-z0-9-]*\/$/.test(settings.basePath))
    throw Error(`${id}: invalid site ID/base path`);
  if (!/^#[a-f\d]{6}$/i.test(settings.themeColor))
    throw Error(`${id}: invalid theme color`);
  if (!Array.isArray(settings.assets) || !settings.assets.length)
    throw Error(`${id}: assets must be explicit`);
  for (const asset of settings.assets) {
    if (
      typeof asset !== "string" ||
      !/^[\w./-]+$/.test(asset) ||
      asset.includes("..") ||
      !(
        asset === "assets/shared" ||
        asset.startsWith("assets/shared/") ||
        asset.startsWith(`assets/sites/${id}/`)
      )
    )
      throw Error(`${id}: invalid asset selection: ${asset}`);
    // Documentation images require individually reviewed entries, never a whole directory.
    if (
      asset.split("/").includes("documentation") &&
      !(await stat(resolve(root, "public", asset))).isFile()
    )
      throw Error(
        `${id}: documentation assets must be individually selected files`,
      );
  }
  if (
    !settings.assets.some(
      (asset) =>
        settings.favicon?.slice(1) === asset ||
        settings.favicon?.startsWith(`/${asset}/`),
    )
  )
    throw Error(`${id}: favicon must be among selected assets`);
  return {
    ...settings,
    directory,
    output: `dist/${settings.basePath.slice(1, -1)}`,
  };
}
export async function registeredSites() {
  const directories = await readdir(resolve(root, "sites"), {
    withFileTypes: true,
  });
  const sites = await Promise.all(
    directories
      .filter((entry) => entry.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((entry) => siteSettings(entry.name)),
  );
  if (new Set(sites.map((site) => site.basePath)).size !== sites.length)
    throw Error("Duplicate site base paths");
  return sites;
}
export async function copyAssets(settings, output) {
  for (const asset of settings.assets) {
    const destination = resolve(output, asset);
    await mkdir(resolve(destination, ".."), { recursive: true });
    await cp(resolve(root, "public", asset), destination, {
      recursive: true,
      dereference: false,
    });
  }
}
export function selectedAsset(settings, pathname) {
  const path = pathname.replace(/^\//, "");
  if (!/^[\w./-]+$/.test(path) || path.includes("..")) return undefined;
  if (
    !settings.assets.some(
      (asset) => path === asset || path.startsWith(`${asset}/`),
    )
  )
    return undefined;
  const file = resolve(root, "public", path);
  const rel = relative(resolve(root, "public"), file);
  return rel.startsWith(`..${sep}`) || rel === ".." ? undefined : file;
}
export function parseArguments(args) {
  const options = { all: false, site: undefined, rest: [] };
  for (let i = 0; i < args.length; i++) {
    const argument = args[i];
    if (argument === "--all") options.all = true;
    else if (argument === "--site") {
      if (options.site || !args[i + 1] || args[i + 1].startsWith("-"))
        throw Error("Provide one site name");
      options.site = args[++i];
    } else if (argument === "--port") {
      if (!args[i + 1] || args[i + 1].startsWith("-"))
        throw Error("--port requires a port number");
      options.rest.push(argument, args[++i]);
    } else if (argument.startsWith("-"))
      throw Error(`Unknown argument: ${argument}`);
    else if (options.site) throw Error("Provide one site name");
    else options.site = argument;
  }
  if (options.all && options.site)
    throw Error("Choose all sites or one site name, not both");
  return options;
}
