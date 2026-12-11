import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { siteSettings } from "../../tooling/sites.mjs";

test("selected site loads directly with its own content, metadata and assets", async ({
  page,
  request,
}, info) => {
  const id = info.project.metadata.siteId as string;
  const settings = await siteSettings(id);
  const document = JSON.parse(
    await readFile(`${settings.directory}/page.json`, "utf8"),
  );
  const errors: string[] = [];
  const ridgeRequests: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (req) => {
    if (/RidgeViewport-.*\.js/.test(req.url())) ridgeRequests.push(req.url());
  });
  await page.emulateMedia({ colorScheme: "light" });
  const response = await request.get("./");
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain(document.metadata.identity.title);
  expect(html).not.toContain('<div id="root"></div>');
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("data-site", id);
  await expect(page).toHaveTitle(document.metadata.identity.title);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    "href",
    `${settings.basePath}${settings.favicon.slice(1)}`,
  );
  await expect(
    page.getByRole("button", {
      name: document.metadata.navigation.sections_label,
      exact: true,
    }),
  ).toBeVisible();
  if (document.metadata.component_library?.enabled) {
    const link = page.getByRole("link", {
      name: document.metadata.component_library.label,
      exact: true,
    });
    await expect(link).toHaveAttribute(
      "href",
      document.metadata.component_library.href,
    );
    expect(
      (
        await request.get(
          new URL(document.metadata.component_library.href, page.url()).href,
        )
      ).ok(),
    ).toBe(true);
  }
  await page.reload();
  expect(new URL(page.url()).pathname).toBe(settings.basePath);
  for (const image of await page.locator("img").all()) {
    const src = await image.getAttribute("src");
    if (!src) continue;
    expect(new URL(src, page.url()).pathname).toMatch(
      new RegExp(`^${settings.basePath}assets/(shared/|sites/${id}/)`),
    );
    expect((await request.get(new URL(src, page.url()).href)).ok()).toBe(true);
  }
  const text = await request.get("./case-study.txt");
  expect(await text.text()).toContain(document.metadata.identity.title);
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (id === "impella") {
    await expect(
      page.locator("#impella-timeline .timeline-batch-nav"),
    ).toHaveCount(0);
  }
  if (id === "fixture") {
    await expect(
      page.locator('[data-bundle-name="content_studio"]'),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Explore Storybook" }),
    ).toHaveCount(0);
    expect(html).not.toContain("Impella");
    const timeline = page.locator(
      '#notes-timeline[data-bundle-name="timeline"]',
    );
    await timeline.scrollIntoViewIfNeeded();
    await expect(timeline).toHaveAttribute("data-scene", "field-track");
    await expect(timeline).toHaveAttribute("data-scene-kind", "html");
    await expect(timeline.locator(".timeline-canvas canvas")).toHaveCount(0);
    await expect(
      timeline.locator('[data-field-waypoint="notes-stop-index"]'),
    ).toBeVisible();
    expect(ridgeRequests).toEqual([]);
    const lightSky = await timeline.evaluate((el) =>
      getComputedStyle(el).getPropertyValue("--map-sky").trim(),
    );
    expect(lightSky).not.toBe("");
    expect(lightSky).not.toBe("#c6dce5");
    expect(lightSky).not.toBe("rgb(198, 220, 229)");
    await timeline.getByRole("button", { name: /^Shared index,/ }).click();
    const viewer = timeline.locator(
      '.milestone-viewer[data-bundle-name="milestone"]',
    );
    await expect(
      viewer.getByRole("heading", { name: "Shared index" }),
    ).toBeVisible();
    await expect(
      viewer.getByText("Readers moved between indexed notes and timeline checkpoints."),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Switch to dark mode", exact: true })
      .click();
    const darkSky = await timeline.evaluate((el) =>
      getComputedStyle(el).getPropertyValue("--map-sky").trim(),
    );
    expect(darkSky).toBe("#13241c");
    expect(darkSky).not.toBe(lightSky);
  }
});

test("theme preferences are isolated between site routes", async ({
  page,
}, info) => {
  const id = info.project.metadata.siteId as string;
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page
    .getByRole("button", { name: "Switch to dark mode", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), `site-theme:${id}`),
  ).toBe("dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  if (id === "fixture") {
    await page.goto("/impella-showcase/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.goto("/field-notes-fixture/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  }
});
