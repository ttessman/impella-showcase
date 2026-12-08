import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"]) {
  test(`the ${theme} timeline ticks grow from the frame edge during preview`, async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== "desktop",
      "Hover interaction in a short desktop preview.",
    );
    await page.setViewportSize({ width: 1280, height: 480 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(
      `/storybook/iframe.html?id=sites-impella-ui-timeline--project-history&viewMode=story&globals=theme:${theme}`,
    );
    const map = page.locator(".timeline-map");
    const footer = map.getByRole("navigation", { name: "Milestone timeline" });
    const controls = map
      .locator("header")
      .getByRole("button", { name: "Controls" });
    await expect(map.locator("canvas")).toBeVisible();
    const intro = map.getByText("Choose a milestone to see what changed.");
    await expect(intro).toBeVisible();
    await expect(intro).toHaveCSS("animation-name", "none");
    const bounds = () =>
      footer.evaluate((element) => {
        const rect = (selector: string) =>
          element.querySelector(selector)!.getBoundingClientRect();
        return {
          top: element.getBoundingClientRect().top,
          bottom: element.getBoundingClientRect().bottom,
          rulerHeight: rect("ol").height,
          caption: rect(".timeline-scrub-caption").y,
          ruler: rect("ol").y,
          tickBottoms: Array.from(
            element.querySelectorAll(".timeline-tick"),
            (tick) => tick.getBoundingClientRect().bottom,
          ),
          frameEdge:
            element.closest(".timeline-stage")!.getBoundingClientRect().bottom -
            1,
          scroll: window.scrollY,
          viewport: window.innerHeight,
        };
      });
    const peek = await bounds();
    const heading = await map
      .getByRole("heading", { name: "Development timeline" })
      .boundingBox();
    const caption = await footer
      .locator(".timeline-scrub-caption > span")
      .first()
      .boundingBox();
    expect(caption!.x).toBeCloseTo(heading!.x, 1);
    const ordinaryTick = footer
      .locator(".timeline-tick:not([data-stop])")
      .first();
    const restingStop = footer.locator(".timeline-tick[data-stop]").first();
    await expect(ordinaryTick).toHaveCSS("width", "2px");
    await expect(restingStop).toHaveCSS("width", "3.5px");
    const ordinaryHeight = () =>
      ordinaryTick.evaluate((tick) => tick.getBoundingClientRect().height);
    const restingHeight = await ordinaryHeight();
    expect(peek.bottom).toBeLessThanOrEqual(peek.viewport);
    expect(peek.rulerHeight).toBe(40);
    expect(peek.bottom - peek.top).toBeLessThan(58);
    const corner = await controls.boundingBox();
    const mapBox = await map.boundingBox();
    expect(corner!.x + corner!.width).toBeGreaterThan(
      mapBox!.x + mapBox!.width * 0.9,
    );
    expect(corner!.y).toBeLessThan(mapBox!.y + 32);
    await footer.getByRole("button", { name: /^Renderer,/ }).hover();
    const expanded = await bounds();
    expect(await ordinaryHeight()).toBeGreaterThan(restingHeight);
    expect(expanded).toEqual(peek);
    expect(peek.bottom).toBeCloseTo(peek.frameEdge, 2);
    for (const bottom of peek.tickBottoms)
      expect(bottom).toBeCloseTo(peek.bottom, 2);
    const peak = footer.locator("[data-peak]");
    const heights = await peak.evaluate((tick) => [
      tick.getBoundingClientRect().height,
      tick.nextElementSibling!.getBoundingClientRect().height,
      tick.nextElementSibling!.nextElementSibling!.getBoundingClientRect()
        .height,
    ]);
    expect(heights[0]).toBeGreaterThan(heights[1]);
    expect(heights[1]).toBeGreaterThan(heights[2]);
    await expect(map.locator("h2")).toHaveText("Renderer");
    const ticks = footer.locator(".timeline-tick");
    await expect(ticks.first()).toHaveAttribute("data-stop", "true");
    await expect(ticks.last()).toHaveAttribute("data-stop", "true");
    await expect(controls).toHaveText("");
    await controls.hover();
    const guide = page.getByRole("dialog", { name: "Timeline controls" });
    await expect(guide.getByText("Pan the map")).toBeVisible();
    await expect(guide.getByText("Ctrl + drag")).toHaveCount(0);
    await expect(guide.getByText("Esc", { exact: true })).toHaveCount(0);
    const popup = await guide.boundingBox();
    expect(popup!.y).toBeGreaterThanOrEqual(corner!.y + corner!.height);
    await footer.getByRole("button", { name: /^Repository opened,/ }).focus();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    const details = page.getByRole("region", {
      name: "Merge the 3.3.2 release",
    });
    await expect(details).toBeFocused();
    await expect(footer.locator('[aria-current="step"] [data-stop]')).toHaveCSS(
      "width",
      "5px",
    );
    await expect(intro).toHaveCount(0);
    await map.locator("canvas").hover({ position: { x: 100, y: 100 } });
    await controls.hover();
    await expect(guide.getByText("Ctrl + drag")).toBeVisible();
    await expect(guide.getByText("Close milestone details")).toBeVisible();
    await expect(details).toBeHidden();
    await controls.click();
    await page.keyboard.press("Escape");
    await expect(guide).toBeHidden();
    await expect(details).toBeVisible();
    await expect(details).toHaveCSS("outline-style", "none");
    expect((await details.boundingBox())!.y).toBeGreaterThan(
      corner!.y + corner!.height,
    );
    await expect(page.getByRole("button", { name: /^Next ·/ })).toHaveCount(0);
    await details.getByRole("button", { name: "Back to start" }).focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("region", {
        name: "Open the native application repository",
      }),
    ).toBeFocused();
    await page.getByRole("button", { name: "Next · Foundation" }).click();
    const body = page.getByRole("group", { name: "Milestone details" });
    const more = page.getByRole("button", { name: "Scroll for more" });
    await expect(more).toBeVisible();
    const pageScroll = await page.evaluate(() => window.scrollY);
    await body.hover();
    await page.mouse.wheel(0, 1500);
    await expect(more).toHaveCount(0);
    await expect(
      body.getByText("Load screen translations during startup."),
    ).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(pageScroll);
    await page.mouse.wheel(0, -1500);
    await expect(more).toBeVisible();
    await more.click();
    await expect(body).toBeFocused();
    await expect
      .poll(() => body.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("heading", { name: "Development timeline" }),
    ).toBeVisible();
    await expect(intro).toHaveCount(0);
  });
}

test("dragging the ridge pans the view and Ctrl-drag orbits an inspected stop", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "Mouse camera gestures.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/storybook/iframe.html?id=sites-impella-ui-timeline--project-history&viewMode=story",
  );
  const canvas = page.locator(".timeline-canvas canvas");
  await expect(canvas).toBeVisible();
  const frame = page.locator(".timeline-reader");
  const bounds = (await canvas.boundingBox())!;
  const x = bounds.x + bounds.width * 0.22;
  const y = bounds.y + bounds.height * 0.65;
  const crop = { x, y, width: 150, height: 90 };
  async function drag() {
    const before = await page.screenshot({ clip: crop });
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 80, y + 25, { steps: 8 });
    await expect(canvas).toHaveCSS("cursor", "grabbing");
    await page.mouse.up();
    await expect
      .poll(async () => (await page.screenshot({ clip: crop })).equals(before))
      .toBe(false);
  }
  await drag();
  await expect(frame).toHaveAttribute("data-phase", "overview");
  await page.getByRole("button", { name: /^Renderer,/ }).click();
  const details = page.getByRole("region", {
    name: "Turn authored content into native screens",
  });
  await expect(details).toBeVisible();
  await page.keyboard.down("Control");
  await drag();
  await page.keyboard.up("Control");
  await expect(details).toBeVisible();
});

test("clicking a minor tick carries the highlight to the endpoint", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "Mouse timeline preview.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    "/storybook/iframe.html?id=sites-impella-ui-timeline--project-history&viewMode=story",
  );
  const stop = page.locator("[data-waypoint]").last();
  const tick = stop.locator(".timeline-tick").first();
  await tick.hover();
  await expect(tick).toHaveAttribute("data-peak", "true");
  await stop.evaluate((element) => {
    const peaks = new Set<Element>();
    const observer = new MutationObserver(() => {
      const peak = element.querySelector("[data-peak]");
      if (peak) peaks.add(peak);
      element.setAttribute("data-observed-peaks", String(peaks.size));
      if (peak?.hasAttribute("data-stop")) observer.disconnect();
    });
    observer.observe(element, {
      attributes: true,
      attributeFilter: ["data-peak"],
      subtree: true,
    });
  });
  await tick.click();
  await expect(stop.locator(".timeline-tick").last()).toHaveAttribute(
    "data-peak",
    "true",
  );
  await expect
    .poll(async () => Number(await stop.getAttribute("data-observed-peaks")))
    .toBeGreaterThan(1);
});

test("scrubbing previews change copy in the heading and visiting clears it", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/storybook/iframe.html?id=sites-impella-ui-timeline--project-history&viewMode=story",
  );
  const map = page.locator(".timeline-map");
  const bounds = (await map.boundingBox())!;
  const leaveRail = () => page.mouse.move(bounds.x + 2, bounds.y + 2);
  const titleSize = () => map.locator("h2").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const overviewSize = await titleSize();
  const foundation = map.locator('[data-waypoint="foundation"]');
  const subhead = map.locator("header .timeline-preview-subhead");
  const summary = "Load screen translations during startup.";
  const tick = foundation.locator("[data-change]").last();
  if (info.project.name === "mobile") {
    await tick.tap();
  } else {
    await tick.hover();
    await expect(subhead).toHaveText(summary);
    const adjacent = tick.locator("xpath=preceding-sibling::*[1]");
    await adjacent.hover();
    await expect(subhead).toHaveText(summary);
    expect(await titleSize()).toBeLessThan(overviewSize);
    await leaveRail();
    expect(await titleSize()).toBe(overviewSize);
    await expect(subhead).toHaveCount(0);
    await expect(map.locator(".timeline-intro")).toHaveCount(0);
    await tick.click();
  }
  const details = page.locator(".timeline-inspector");
  await expect(details.locator("h3")).toHaveText("Foundation");
  await expect(details.locator("[data-highlighted]")).toContainText(summary);
  await expect(subhead).toHaveCount(0);
  if (info.project.name !== "mobile") {
    await leaveRail();
    await tick.hover();
    await expect(subhead).toHaveText(summary);
    await expect(map.locator("h2")).toHaveText("Foundation");
    await expect(details).toBeHidden();
    await expect(details).toHaveAttribute("inert", "");
    await leaveRail();
    await expect(details).toBeVisible();
    await expect(details.locator("h3")).toHaveText("Foundation");
    await expect(subhead).toHaveCount(0);
    await foundation.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await expect(subhead).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(details.locator("h3")).toHaveText("Renderer");
    await expect(subhead).toHaveCount(0);
  }
});
