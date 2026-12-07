import console from "node:console";
import process from "node:process";
import { startDevelopment } from "../tooling/development.mjs";
import {
  parseArguments,
  siteSettings,
  registeredSites,
} from "../tooling/sites.mjs";

const options = parseArguments(process.argv.slice(2));
const sites = options.site
  ? [await siteSettings(options.site)]
  : await registeredSites();
const port = options.rest.length ? Number(options.rest[1]) : 5173;
if (
  options.rest.length > 2 ||
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535
)
  throw Error("Provide a valid --port number");
const development = await startDevelopment(sites, port);
for (const site of sites)
  console.log(`  ${site.id}: http://127.0.0.1:${port}${site.basePath}`);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, async () => {
    await development.close();
    process.exit(0);
  });
