import assert from "node:assert/strict";
import console from "node:console";
import { setTimeout } from "node:timers";
import { chromium } from "@playwright/test";
import { startDevelopment } from "../tooling/development.mjs";
import { siteSettings, parseArguments } from "../tooling/sites.mjs";

assert.deepEqual(parseArguments([]), { all: false, site: undefined, rest: [] });
assert.equal(parseArguments(["impella"]).site, "impella");
assert.equal(parseArguments(["--site", "impella"]).site, "impella");
assert.deepEqual(parseArguments(["impella", "--port", "5183"]).rest, [
  "--port",
  "5183",
]);
assert.throws(() => parseArguments(["impella", "fixture"]), /one site/);
assert.throws(() => parseArguments(["--all", "impella"]), /all sites/);
assert.throws(() => parseArguments(["--port"]), /port number/);
assert.throws(() => parseArguments(["--unknown"]), /Unknown argument/);

const sites = await Promise.all([
  siteSettings("impella"),
  siteSettings("fixture"),
]);
const development = await startDevelopment(sites, 0);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const origin = `http://127.0.0.1:${development.port}`;
  const errors = [];
  const messages = [[], []];
  const pages = await Promise.all(
    sites.map(async (site, i) => {
      const page = await browser.newPage();
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("websocket", (socket) =>
        socket.on("framereceived", ({ payload }) => {
          try {
            messages[i].push(JSON.parse(payload.toString()));
          } catch {
            /* Not a JSON event. */
          }
        }),
      );
      await page.goto(`${origin}${site.basePath}`);
      await page.locator(".reading-actions").waitFor();
      assert.equal(
        await page.locator("html").getAttribute("data-site"),
        site.id,
      );
      return page;
    }),
  );
  // Vite's real websocket channels share the HTTP port, with independent base paths.
  for (
    let tries = 0;
    tries < 100 &&
    !messages.every((events) =>
      events.some((event) => event.type === "connected"),
    );
    tries++
  )
    await new Promise((resolve) => setTimeout(resolve, 50));
  assert(
    messages.every((events) =>
      events.some((event) => event.type === "connected"),
    ),
    "Every site needs its own connected HMR channel",
  );
  development.servers[0].ws.send({
    type: "custom",
    event: "verify-site-channel",
    data: "impella",
  });
  for (
    let tries = 0;
    tries < 100 &&
    !messages[0].some((event) => event.event === "verify-site-channel");
    tries++
  )
    await new Promise((resolve) => setTimeout(resolve, 50));
  assert(messages[0].some((event) => event.event === "verify-site-channel"));
  assert(
    !messages[1].some((event) => event.event === "verify-site-channel"),
    "Impella HMR must not reach the fixture",
  );
  assert.equal(
    (
      await pages[1].request.get(
        `${origin}${sites[1].basePath}assets/sites/impella/production/apple-home.webp`,
      )
    ).status(),
    404,
  );
  assert.equal(
    (await pages[0].request.get(`${origin}/unknown-site/`)).status(),
    404,
  );
  await development.servers[0].restart();
  for (let i = 0; i < pages.length; i++) {
    await pages[i].reload();
    await pages[i].locator(".reading-actions").waitFor();
    assert.equal(
      await pages[i].locator("html").getAttribute("data-site"),
      sites[i].id,
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await development.close();
}

const selected = await startDevelopment([sites[0]], 0);
try {
  const page = await (await chromium.launch({ channel: "chrome" })).newPage();
  try {
    const result = await page.request.get(
      `http://127.0.0.1:${selected.port}${sites[1].basePath}`,
    );
    assert.equal(
      result.status(),
      404,
      "Selected development must not serve other sites",
    );
  } finally {
    await page.context().browser().close();
  }
} finally {
  await selected.close();
}
console.log(
  "CLI selection, shared-port development, site isolation, independent HMR and restart behavior verified.",
);
