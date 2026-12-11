import { expect, test } from "@playwright/test";

test("the stacked timeline introduces the project before the first milestone visit", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/storybook/iframe.html?id=sites-impella-ui-timeline--project-history&viewMode=story",
  );
  const timeline = page.getByRole("region", { name: "Development timeline" });
  const map = timeline.locator(".timeline-map");
  const introduction = page.getByRole("region", {
    name: "Project introduction",
  });
  await expect(map.locator("canvas")).toBeVisible();

  if (info.project.name !== "mobile") {
    await expect(introduction).toBeHidden();
    await page.addStyleTag({ content: ".timeline-reader { max-width: 560px; }" });
  }

  await expect(introduction).toBeVisible();
  const scrubber = map.getByRole("navigation", { name: "Milestone timeline" });
  const ruler = (await scrubber.boundingBox())!;
  const mapBox = (await map.boundingBox())!;
  expect(mapBox.y + mapBox.height - ruler.y - ruler.height).toBeCloseTo(6, 1);
  const welcomeHeading = introduction.getByRole("heading", {
    name: "See how Impella took shape",
    level: 3,
  });
  await expect(welcomeHeading).toHaveCSS("text-align", "center");
  await expect(
    introduction.getByText("Follow the native app from its first commit to the 3.3.2 release merge."),
  ).toBeVisible();
  if (info.project.name === "mobile") {
    await expect(page.locator("[data-story-canvas]")).toHaveCSS("padding", "0px");
    await expect(timeline).toHaveCSS("width", `${page.viewportSize()!.width}px`);
    const mapHeight = (await map.boundingBox())!.height;
    const panelHeight = (await introduction.boundingBox())!.height;
    expect(mapHeight + panelHeight).toBeCloseTo(716, 0);
    expect(mapHeight / (mapHeight + panelHeight)).toBeCloseTo(0.65);
  }
  const overview = (await introduction.boundingBox())!;
  const timelineHeight = () =>
    timeline.evaluate((element) => element.getBoundingClientRect().height);
  const overviewHeight = await timelineHeight();
  expect(overview.y).toBeGreaterThanOrEqual(
    await map.evaluate((element) => element.getBoundingClientRect().bottom),
  );

  const options = map.getByRole("button", { name: "Map options" });
  const optionsBounds = (await options.boundingBox())!;
  expect(optionsBounds.width).toBeCloseTo(28, 0);
  expect(optionsBounds.height).toBeCloseTo(28, 0);
  const dialog = page.getByRole("dialog", { name: "Map options" });
  const stageWidth = await timeline
    .locator(".timeline-stage")
    .evaluate((element) => element.clientWidth);
  await options.hover();
  await expect(dialog).toBeHidden();
  await options.click();
  await expect(dialog.getByRole("heading", { name: "Controls" })).toBeVisible();
  await expect(dialog.locator("dt").filter({ hasText: "Swipe" }).locator("svg")).toBeVisible();
  await expect(dialog.locator("dt").filter({ hasText: "Scrub" }).locator("svg")).toBeVisible();
  await expect(dialog.getByText("Swipe left on the map", { exact: false })).toBeVisible();
  await expect(dialog.getByText("Drag the scrubber", { exact: false })).toBeVisible();
  await expect(dialog.getByText("Drag with two fingers", { exact: false })).toBeVisible();
  await expect(dialog.getByText("Pinch to zoom out", { exact: false })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Controls", exact: true })).toHaveCount(0);
  expect((await dialog.boundingBox())!.width).toBeCloseTo(stageWidth - 24);
  await expect(page.locator(".timeline-welcome")).toBeVisible();
  await expect(introduction).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(options).toBeFocused();

  const start = introduction.getByRole("button", {
    name: "Explore the project",
  });
  await expect(start).toHaveClass(/button-secondary/);
  await expect(start).toHaveCSS("position", "absolute");
  const startBounds = (await start.boundingBox())!;
  expect(startBounds.y + startBounds.height).toBeLessThan(
    (await scrubber.boundingBox())!.y,
  );
  await start.click();
  await expect(introduction).toHaveCount(0);
  const details = page.getByRole("region", {
    name: "Open the native application repository",
  });
  await expect(details).toBeVisible();
  await expect(details).toHaveCSS("border-radius", "0px");
  await expect(
    details.getByRole("button", { name: "Close details" }),
  ).toHaveCount(0);
  expect((await details.boundingBox())!.height).toBe(overview.height);
  expect(await timelineHeight()).toBe(overviewHeight);
  expect((await details.boundingBox())!.width).toBeCloseTo(
    (await map.boundingBox())!.width,
  );

  await options.click();
  await expect(page.locator(".timeline-inspector")).toBeVisible();
  await dialog.getByRole("button", { name: "Close map options" }).click();
  await expect(options).toBeFocused();
  await options.click();
  await dialog.getByRole("button", { name: "Reset view" }).click();
  await expect(dialog).toBeHidden();
  await expect(details).toBeVisible();

  await map.locator('[data-waypoint="foundation"] [data-change]').last().hover();
  await expect(map.locator(".timeline-preview-subhead")).toHaveText(
    "Load screen translations during startup.",
  );
  await expect(details).toBeVisible();
  await expect(details).not.toHaveAttribute("inert");

  const next = details.getByRole("button", { name: "Next · Foundation" });
  await expect(next).toHaveText("Foundation");
  const nextBounds = (await next.boundingBox())!;
  expect(nextBounds.y + nextBounds.height).toBeLessThan(
    (await scrubber.boundingBox())!.y,
  );
  expect(nextBounds.x + nextBounds.width).toBeCloseTo(
    startBounds.x + startBounds.width,
  );
  await next.click();
  await expect(timeline.getByRole("heading", { name: "Foundation" })).toBeVisible();
  await expect(timeline.locator(".milestone-changes")).toHaveCount(0);
  await expect(timeline.getByRole("button", { name: "Scroll for more" })).toHaveCount(0);
  const showChanges = timeline.getByRole("button", { name: "View 2 changes" });
  const changesBounds = (await showChanges.boundingBox())!;
  const rendererBounds = (await timeline.getByRole("button", { name: "Next · Renderer" }).boundingBox())!;
  expect(changesBounds.height).toBeCloseTo(rendererBounds.height, 0);
  expect(changesBounds.y + changesBounds.height).toBeLessThan((await scrubber.boundingBox())!.y);
  expect(changesBounds.x + changesBounds.width).toBeLessThan(rendererBounds.x);
  await expect(showChanges).toHaveText("");
  await showChanges.click();
  const changes = page.getByRole("dialog", { name: "Foundation changes" });
  await expect(changes.getByText("Load screen translations during startup.")).toBeVisible();
  await changes.getByRole("button", { name: "Close foundation changes" }).click();
  await expect(showChanges).toBeFocused();

  await timeline
    .getByRole("button", { name: "Return to project history" })
    .click();
  await expect(introduction).toBeVisible();
  expect(await timelineHeight()).toBe(overviewHeight);
});

for (const width of [393, 440]) {
  test(`returning to the overview keeps the ${width}px panel visible throughout`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "mobile", "Phone viewport with touch input.");
    await page.setViewportSize({ width, height: 852 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(
      "/storybook/iframe.html?id=sites-impella-ui-timeline--project-history&viewMode=story",
    );
    const timeline = page.getByRole("region", { name: "Development timeline" });
    const introduction = timeline.getByRole("region", {
      name: "Project introduction",
    });
    await timeline.getByRole("button", { name: "Map options" }).tap();
    await page.getByRole("button", { name: "Reset view" }).tap();
    await introduction
      .getByRole("button", { name: "Explore the project" })
      .tap();
    await expect(timeline).toHaveAttribute("data-transition-id", /\d+/);
    const visitId = Number(await timeline.getAttribute("data-transition-id"));
    await expect(timeline).toHaveAttribute("data-phase", "inspecting");

    const frames = timeline.evaluate((reader) => new Promise((resolve) => {
      const height = reader.getBoundingClientRect().height;
      const started = performance.now();
      let sawReturn = false;
      let stable = true;

      function sample(now: number) {
        const phase = reader.getAttribute("data-phase");
        sawReturn ||= phase === "returning";
        if (sawReturn) {
          const panel = reader.querySelector(".timeline-inspector, .timeline-welcome");
          const style = panel && getComputedStyle(panel);
          stable &&= Boolean(
            style?.visibility === "visible" && style.opacity === "1" &&
            reader.getBoundingClientRect().height === height,
          );
        }
        if ((sawReturn && phase === "overview") || now - started > 5000) {
          resolve({ sawReturn, stable });
        } else {
          requestAnimationFrame(sample);
        }
      }

      requestAnimationFrame(sample);
    }));
    await timeline.getByRole("button", { name: "Return to project history" }).tap();
    await expect(timeline).toHaveAttribute("data-transition-id", String(visitId + 1));
    await expect(introduction).toBeVisible();
    expect(await frames).toEqual({ sawReturn: true, stable: true });
  });
}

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
      `/storybook/iframe.html?id=sites-impella-ui-timeline--changes-side-peek&viewMode=story&globals=theme:${theme}`,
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
    const fadeHeight = await footer.evaluate((element) =>
      parseFloat(getComputedStyle(element, "::before").blockSize),
    );
    expect(fadeHeight).toBeCloseTo(restingHeight, 2);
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
    await expect(map.locator("h2")).toHaveText("Renderer");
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
    await expect(
      details.getByRole("button", { name: "Close details" }),
    ).toBeVisible();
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
    const next = page.getByRole("button", { name: "Next · Foundation" });
    await expect(next).toHaveText("Next · Foundation");
    await expect(next).not.toHaveCSS("position", "absolute");
    await next.click();
    const foundationDetails = page.getByRole("region", {
      name: "Establish the native foundation",
    });
    const body = foundationDetails.getByRole("group", { name: "Milestone details" });
    const changesTrigger = foundationDetails.getByRole("button", { name: "View 2 changes" });
    const changes = page.getByRole("dialog", { name: "Foundation changes" });
    await expect(changesTrigger).toHaveText("");
    await expect(body.getByText("Load screen translations during startup.")).toHaveCount(0);
    await changesTrigger.hover();
    await expect(changes).toBeHidden();
    const closedBounds = (await foundationDetails.boundingBox())!;
    await changesTrigger.click();
    await expect(changes.getByText("Load screen translations during startup.")).toBeVisible();
    await expect(body).toBeVisible();
    await expect(map.locator("canvas")).toBeVisible();
    const popoverBounds = (await changes.boundingBox())!;
    const openBounds = (await foundationDetails.boundingBox())!;
    expect(openBounds.x - closedBounds.x).toBeGreaterThanOrEqual(20);
    expect(openBounds.width).toBeCloseTo(closedBounds.width, 1);
    expect(openBounds.x - (popoverBounds.x + popoverBounds.width)).toBeCloseTo(28, 0);
    await page.keyboard.press("Escape");
    await expect(changes).toBeHidden();
    await expect(changesTrigger).toBeFocused();
    expect((await foundationDetails.boundingBox())!.x).toBeCloseTo(closedBounds.x, 1);
    await changesTrigger.click();
    await expect(changes).toBeVisible();
    await controls.hover();
    await expect(guide).toBeVisible();
    await expect(changes).toBeHidden();
    await expect(foundationDetails).toBeHidden();
    await controls.click();
    await page.keyboard.press("Escape");
    await expect(guide).toBeHidden();
    await expect(foundationDetails).toBeVisible();
    await expect(changes).toBeHidden();
    await expect(page.getByRole("button", { name: "Scroll for more" })).toHaveCount(0);

    await page.setViewportSize({ width: 1280, height: 320 });
    const pageScroll = await page.evaluate(() => window.scrollY);
    await body.hover();
    await page.mouse.wheel(0, 250);
    await expect
      .poll(() => body.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    const scrollBounds = (await body.boundingBox())!;
    const closeBounds = (await foundationDetails.getByRole("button", { name: "Close details" }).boundingBox())!;
    expect(scrollBounds.x + scrollBounds.width).toBeLessThan(closeBounds.x);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageScroll);
    await body.focus();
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

test("touch scrolls with one finger and moves the map with two or more", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "mobile", "Phone viewport with touch input.");
  await page.setViewportSize({ width: 390, height: 550 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/storybook/iframe.html?id=sites-impella-ui-timeline--project-history&viewMode=story",
  );
  const timeline = page.getByRole("region", { name: "Development timeline" });
  const canvas = timeline.locator("canvas.is-draggable");
  await expect(canvas).toBeVisible();
  const session = await page.context().newCDPSession(page);

  async function drag(fingers: number, dx: number, dy: number, spread = 0) {
    const bounds = (await canvas.boundingBox())!;
    const x = Math.round(bounds.x + bounds.width * 0.3);
    const y = Math.round(bounds.y + bounds.height * 0.45);
    const touchPoints = (progress: number) =>
      Array.from({ length: fingers }, (_, id) => ({
        id,
        x: x + id * 28 + (dx + (id - (fingers - 1) / 2) * spread) * progress,
        y: y + id * 6 + dy * progress,
      }));

    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: touchPoints(0),
    });
    for (let step = 1; step <= 8; step++) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: touchPoints(step / 8),
      });
    }
    if (fingers >= 2) await expect(canvas).toHaveClass(/is-dragging/);
    else await expect(canvas).not.toHaveClass(/is-dragging/);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(canvas).not.toHaveClass(/is-dragging/);
  }

  async function expectMapDrag(fingers: number, dx = 72, dy = 24, spread = 0) {
    const bounds = (await canvas.boundingBox())!;
    const clip = { x: bounds.x + 70, y: bounds.y + 100, width: 150, height: 80 };
    const before = await page.screenshot({ clip });
    await drag(fingers, dx, dy, spread);
    await expect
      .poll(async () => (await page.screenshot({ clip })).equals(before))
      .toBe(false);
  }

  await expectMapDrag(2);
  await expect(timeline).toHaveAttribute("data-phase", "overview");
  await expectMapDrag(2, 0, 0, 40);
  await timeline.getByRole("button", { name: /^Renderer,/ }).tap();
  const details = timeline.getByRole("region", {
    name: "Turn authored content into native screens",
  });
  await expect(details).toBeVisible();
  await expectMapDrag(2);
  await expectMapDrag(3);
  await expect(details).toBeVisible();
  await drag(1, 0, -110);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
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

test("touch swipes navigate milestones on the map and details at both layout widths", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "mobile", "Phone viewport with touch input.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/storybook/iframe.html?id=sites-impella-ui-timeline--project-history&viewMode=story",
  );
  const body = page.locator(".timeline-detail-content");
  const map = page.locator(".timeline-canvas[data-touch-swipe]");
  await expect(page.getByRole("button", { name: "Explore the project" })).toBeEnabled();
  const session = await page.context().newCDPSession(page);

  async function swipe(dx: number, surface = body) {
    const bounds = (await surface.boundingBox())!;
    const x = bounds.x + bounds.width * 0.36;
    const y = bounds.y + bounds.height / 2;
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + dx, y }],
    });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  await swipe(-110, map);
  await expect(body.getByRole("heading", { name: "Repository opened" })).toBeVisible();
  await swipe(-110);
  await expect(body.getByRole("heading", { name: "Foundation" })).toBeVisible();
  await swipe(110, map);
  await expect(body.getByRole("heading", { name: "Repository opened" })).toBeVisible();

  await page.setViewportSize({ width: 860, height: 852 });
  await page.reload();
  await expect(map.locator("canvas")).toBeVisible();
  await expect(page.getByRole("button", { name: "Explore the project" })).toBeHidden();
  await swipe(-110, map);
  await expect(body.getByRole("heading", { name: "Repository opened" })).toBeVisible();
  await swipe(-110, map);
  await expect(body.getByRole("heading", { name: "Foundation" })).toBeVisible();
  await swipe(110);
  await expect(body.getByRole("heading", { name: "Repository opened" })).toBeVisible();
});

test("touch dragging previews the scrubber and release visits the chosen change", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "mobile", "Phone viewport with touch input.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/storybook/iframe.html?id=sites-impella-ui-timeline--project-history&viewMode=story",
  );
  await page.getByRole("button", { name: "Explore the project" }).tap();
  const details = page.locator(".timeline-inspector");
  await expect(details.getByRole("heading", { name: "Repository opened" })).toBeVisible();

  const map = page.locator(".timeline-map");
  const track = map.getByRole("navigation", { name: "Milestone timeline" }).locator("ol");
  const bounds = (await track.boundingBox())!;
  const y = bounds.y + bounds.height - 2;
  const firstX = bounds.x + 5;
  const renderer = (await track
    .getByRole("button", { name: /^Renderer,/ })
    .locator("[data-stop]")
    .boundingBox())!;
  const foundation = (await track.locator('[data-waypoint="foundation"] [data-change]').last().boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const summary = "Load screen translations during startup.";
  const preview = map.locator(".timeline-preview-subhead");

  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: firstX, y }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: renderer.x + renderer.width / 2, y }],
  });
  await expect(map.getByRole("heading", { name: "Renderer" })).toBeVisible();
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: foundation.x + foundation.width / 2, y }],
  });
  await expect(preview).toHaveText(summary);
  await expect(details.getByRole("heading", { name: "Repository opened" })).toBeVisible();
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(details.getByRole("heading", { name: "Foundation" })).toBeVisible();
  await details.getByRole("button", { name: "View 2 changes" }).tap();
  const changes = page.getByRole("dialog", { name: "Foundation changes" });
  const highlighted = changes.locator("[data-highlighted]");
  await expect(highlighted).toContainText(summary);
  const highlightedBounds = (await highlighted.boundingBox())!;
  const dateBounds = (await highlighted.locator("time").boundingBox())!;
  expect(dateBounds.x - highlightedBounds.x).toBeCloseTo(10, 1);
  await expect(changes.getByRole("link")).toHaveCount(0);
  await changes.getByRole("button", { name: "Close foundation changes" }).tap();
  await expect(preview).toHaveCount(0);

  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: firstX, y }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: renderer.x + renderer.width / 2, y }],
  });
  await expect(map.getByRole("heading", { name: "Renderer" })).toBeVisible();
  await session.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await expect(preview).toHaveCount(0);
  await expect(details.getByRole("heading", { name: "Foundation" })).toBeVisible();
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
  const changesTrigger = details.getByRole("button", { name: "View 2 changes" });
  const inline = info.project.name !== "mobile";
  const detailsBounds = (await details.boundingBox())!;
  if (inline) {
    await leaveRail();
    const caption = map.locator(".timeline-scrub-caption");
    await expect(caption).toContainText("Foundation");
    const before = await caption.textContent();
    const handoffTick = map.locator('[data-waypoint="handoff"] [data-stop]');
    const tickBounds = (await handoffTick.boundingBox())!;
    const x = tickBounds.x + tickBounds.width / 2;
    await page.mouse.move(x, tickBounds.y + tickBounds.height / 2);
    expect(await details.getAttribute("data-scrubbing")).toBeNull();
    expect(await caption.textContent()).toBe(before);
    await page.mouse.move(x, tickBounds.y + tickBounds.height + 8);
    await page.waitForTimeout(150);
    await expect(details).toBeVisible();
    await expect(subhead).toHaveCount(0);
    await expect(caption).toHaveText(before!);
  }
  if (info.project.name === "mobile") {
    await changesTrigger.tap();
  } else {
    await changesTrigger.click();
  }
  const changes = inline
    ? details.getByRole("group", { name: "Milestone changes" })
    : page.getByRole("dialog", { name: "Foundation changes" });
  await expect(changes.locator("[data-highlighted]")).toContainText(summary);
  await expect(changes.getByText("My change", { exact: true })).toHaveCount(1);
  await expect(changes.locator("[data-highlighted] small")).toHaveText("My change");
  if (inline) {
    await expect(changes).toBeFocused();
    await expect(details.locator("h3")).toHaveText("Foundation");
    await expect(details.getByText("My contribution")).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Foundation changes" })).toHaveCount(0);
    expect(await details.boundingBox()).toEqual(detailsBounds);
    const controls = details.getByRole("navigation", { name: "Milestone controls" });
    const back = controls.getByRole("button", { name: "Back", exact: true });
    await expect(controls.getByRole("button")).toHaveCount(1);
    const controlBounds = (await controls.boundingBox())!;
    const backBounds = (await back.boundingBox())!;
    expect(backBounds.x).toBeCloseTo(controlBounds.x, 1);
    const help = map.getByRole("button", { name: "Controls" });
    const guide = page.getByRole("dialog", { name: "Timeline controls" });
    await help.hover();
    await expect(guide).toBeVisible();
    await expect(details).toBeHidden();
    await expect(details).toHaveAttribute("inert", "");
    await help.click();
    await page.keyboard.press("Escape");
    await expect(guide).toBeHidden();
    await expect(changes).toBeVisible();
    await tick.hover();
    await expect(details).toHaveAttribute("data-motion-name", "fade-out");
    await expect(details).toHaveAttribute("inert", "");
    await expect(details).toBeHidden();
    await leaveRail();
    await expect(details).toHaveAttribute("data-motion-name", "slide-back");
    await expect(changes).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(changesTrigger).toBeFocused();
    await changesTrigger.click();
    await back.click();
    await expect(details.getByText("My contribution")).toBeVisible();
    await expect(controls.getByRole("button", { name: "Next · Renderer" })).toBeVisible();
  } else {
    await changes.getByRole("button", { name: "Close foundation changes" }).click();
  }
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

test("case study page mounts the authored timeline below production screenshots on demand", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  const lazyChunks: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("request", (request) => {
    if (/RidgeViewport-.*\.js/.test(request.url()))
      lazyChunks.push(request.url());
  });
  await page.goto("./");
  const section = page.locator("#product");
  const timeline = section.locator('#impella-timeline[data-bundle-name="timeline"]');
  await expect(timeline).toBeAttached();
  expect(lazyChunks).toEqual([]);

  const gallery = section.locator(".product-gallery");
  const galleryBox = (await gallery.boundingBox())!;
  const timelineBox = (await timeline.boundingBox())!;
  expect(timelineBox.y).toBeGreaterThan(galleryBox.y + galleryBox.height);

  await timeline.scrollIntoViewIfNeeded();
  await expect(timeline.locator(".timeline-canvas canvas")).toBeVisible();
  expect(lazyChunks.length).toBeGreaterThan(0);

  // Scrolling away unmounts R3F <Canvas>; returning must remount 3D without falling back to ScrubberScene.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(timeline.locator(".timeline-canvas canvas")).toHaveCount(0);
  await timeline.scrollIntoViewIfNeeded();
  await expect(timeline).toHaveAttribute("data-scene", "ridge");
  await expect(timeline).toHaveAttribute("data-scene-kind", "3d");
  await expect(timeline.locator(".timeline-canvas canvas")).toBeVisible();
  await expect(timeline.locator(".scrubber-scene")).toHaveCount(0);

  if (info.project.name === "mobile") {
    expect((await timeline.boundingBox())!.width).toBeCloseTo(
      page.viewportSize()!.width,
      1,
    );
    await timeline.getByRole("button", { name: "Map options" }).click();
    const mapDialog = page.getByRole("dialog", { name: "Map options" });
    await expect(mapDialog.getByText("Pan", { exact: true })).toBeVisible();
    await expect(mapDialog.getByText("Rotate", { exact: true })).toBeVisible();
    await expect(mapDialog.getByText("Zoom", { exact: true })).toBeVisible();
    await expect(mapDialog.getByRole("button", { name: "Reset view" })).toBeVisible();
    const closeMap = mapDialog.getByRole("button", { name: "Close map options" });
    await expect(closeMap).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(closeMap).toHaveCSS("border-top-width", "0px");
    await expect(closeMap).toHaveCSS("width", "28px");
    await closeMap.click();
    await expect(mapDialog).toBeHidden();
    await timeline.getByRole("button", { name: "Explore the project" }).click();
    await expect(
      timeline.locator('.milestone-viewer[data-bundle-name="milestone"]'),
    ).toBeVisible();
    await timeline
      .getByRole("button", { name: "Return to project history" })
      .click();
  } else {
    await timeline.getByRole("button", { name: /^Handoff,/ }).click();
    const viewer = timeline.locator(
      '.milestone-viewer[data-bundle-name="milestone"]',
    );
    await expect(viewer.getByRole("heading", { name: "Handoff" })).toBeVisible();
    await timeline.getByRole("button", { name: "View 3 changes" }).click();
    await expect(
      timeline.getByText(
        "Document article, collection, landing screen and checklist authoring patterns.",
      ),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await timeline
      .getByRole("button", { name: "Return to project history" })
      .click();
  }
  await timeline.screenshot({
    path: `test-results/${info.project.name}-impella-timeline.png`,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
