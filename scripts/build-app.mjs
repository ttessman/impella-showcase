import process from "node:process";
import { spawnSync } from "node:child_process";
const result = spawnSync(
  process.execPath,
  ["scripts/build.mjs", ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: { ...process.env, STORYBOOK_ENABLED: "false" },
  },
);
process.exit(result.status ?? 1);
