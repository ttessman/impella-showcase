import { expect, test } from "@playwright/test";

test("scrubber scene renders HTML waypoints without Three.js or 3D-only gestures", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const threeRequests: string[] = [];
  page.on("request", (request) => {
    if (/RidgeViewport-.*\.js|three/.test(request.url())) {
      threeRequests.push(request.url());
    }
  });

  await page.goto(
    "/storybook/iframe.html?id=shared-ui-timeline--scrubber&viewMode=story",
  );

  const scene = page.locator('[data-scene="scrubber"][data-scene-kind="html"]');
  await expect(scene).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(threeRequests).toEqual([]);

  if (info.project.name === "mobile") {
    await page.getByRole("button", { name: "Map options" }).click();
    const dialog = page.getByRole("dialog", { name: "Map options" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Pan the map")).toHaveCount(0);
    await expect(dialog.getByText("Ctrl + drag")).toHaveCount(0);
    await expect(dialog.getByText("Reset view")).toHaveCount(0);
    await expect(dialog.getByText("Pinch to zoom")).toHaveCount(0);
  } else {
    await page.getByRole("button", { name: "Controls" }).click();
    const dialog = page.getByRole("dialog", { name: "Timeline controls" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Pan the map")).toHaveCount(0);
    await expect(dialog.getByText("Ctrl + drag")).toHaveCount(0);
    await expect(dialog.getByText("Reset view")).toHaveCount(0);
    await expect(dialog.getByText("Pinch to zoom")).toHaveCount(0);
  }
});

test("timeline supports custom labels and custom backdrop asset", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/storybook/iframe.html?id=shared-ui-timeline--custom-labels-and-backdrop&viewMode=story",
  );

  const stage = page.locator(".timeline-stage");
  await expect(stage).toBeVisible();

  const panorama = await stage.evaluate((element) =>
    getComputedStyle(element).getPropertyValue("--timeline-panorama"),
  );
  expect(panorama).toContain("field-notes.svg");

  const explore = page.getByRole("button", { name: "Open build log" });
  if (info.project.name === "mobile") {
    await expect(explore).toBeVisible();
    await explore.click();
  } else {
    await expect(stage.locator(".timeline-intro")).toHaveText(
      "Pick a stop to read its notes.",
    );
    await expect(stage.locator(".timeline-welcome button")).toHaveText(
      "Open build log",
    );
    await stage.locator("[data-waypoint]").first().click();
  }

  const details = stage.locator(".timeline-inspector");
  await expect(details).toBeVisible();
  await expect(stage.getByText("Build log", { exact: false })).toBeVisible();

  for (let step = 0; step < 5; step++) {
    const hasPersonalScope =
      (await details.getByText("Personal scope", { exact: false }).count()) > 0;
    const hasChanges =
      (await details.getByRole("button", { name: /^View / }).count()) > 0;
    if (hasPersonalScope && hasChanges) break;
    const nextButton = details.getByRole("button", { name: /^Next\b/ });
    if ((await nextButton.count()) === 0) break;
    await nextButton.click();
  }

  await expect(details.getByText("Personal scope", { exact: false })).toBeVisible();
  await details.getByRole("button", { name: /^View / }).click();
  await expect(page.getByText("Authored entry", { exact: false })).toBeVisible();
});

test("long history hides batch nav when desktop pageSize fits and windows mobile at 10 stops", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/storybook/iframe.html?id=shared-ui-timeline--long-history&viewMode=story",
  );

  const timeline = page.locator(".timeline-reader");
  await expect(timeline).toBeVisible();
  const batchNav = timeline.locator(".timeline-batch-nav");

  if (info.project.name !== "mobile") {
    await expect(batchNav).toHaveCount(0);
    await expect(timeline.locator("[data-waypoint]")).toHaveCount(24);
    return;
  }

  await expect(batchNav).toBeVisible();
  const initialWaypoints = await timeline.locator("[data-waypoint]").count();
  expect(initialWaypoints).toBeGreaterThan(0);
  expect(initialWaypoints).toBeLessThanOrEqual(10);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  const prevBatch = batchNav.getByRole("button", {
    name: "Previous phase",
    exact: true,
  });
  const nextBatch = batchNav.getByRole("button", {
    name: "Next phase",
    exact: true,
  });
  const trigger = batchNav.locator(".timeline-batch-trigger");

  await expect(prevBatch).toBeDisabled();
  await expect(nextBatch).toBeEnabled();
  await expect(trigger).toContainText("Phase 1 · Foundations");

  await trigger.click();
  const dropdown = page.locator(".timeline-batch-dropdown");
  await expect(dropdown).toBeVisible();
  await dropdown
    .locator("[data-dropdown-item]")
    .filter({ hasText: "Phase 2 · Expansion" })
    .click();
  await expect(dropdown).toBeHidden();
  await expect(trigger).toContainText("Phase 2 · Expansion");
  expect(await timeline.locator("[data-waypoint]").count()).toBeLessThanOrEqual(
    10,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await trigger.click();
  await expect(dropdown).toBeVisible();
  await dropdown
    .locator("[data-dropdown-item]")
    .filter({ hasText: "Phase 3 · Polish" })
    .click();
  await expect(trigger).toContainText("Phase 3 · Polish");
  await expect(nextBatch).toBeDisabled();
  await expect(prevBatch).toBeEnabled();

  await prevBatch.click();
  await expect(trigger).toContainText("Phase 2 · Expansion");
  await expect(nextBatch).toBeEnabled();

  await nextBatch.click();
  await expect(trigger).toContainText("Phase 3 · Polish");
  await expect(nextBatch).toBeDisabled();

  await trigger.click();
  await dropdown
    .locator("[data-dropdown-item]")
    .filter({ hasText: "Phase 1 · Foundations" })
    .click();
  await expect(trigger).toContainText("Phase 1 · Foundations");

  await timeline.locator("[data-waypoint]").last().tap();
  const details = timeline.locator(".timeline-inspector");
  await expect(details).toBeVisible();
  await expect(details.locator("h3")).toHaveText("Stop 08");

  const body = details.locator(".timeline-detail-content");
  const session = await page.context().newCDPSession(page);
  async function swipe(dx: number) {
    const bounds = (await body.boundingBox())!;
    const x = bounds.x + bounds.width * 0.5;
    const y = bounds.y + bounds.height * 0.5;
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + dx, y }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }

  await swipe(-110);
  await expect(details.locator("h3")).toHaveText("Stop 09");
  await expect(trigger).toContainText("Phase 2 · Expansion");

  await swipe(110);
  await expect(details.locator("h3")).toHaveText("Stop 08");
  await expect(trigger).toContainText("Phase 1 · Foundations");
});

test("paged long history crosses batch boundaries via Next, Previous, arrows, and Back to start", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/storybook/iframe.html?id=shared-ui-timeline--long-history-paged&viewMode=story",
  );

  const timeline = page.locator(".timeline-reader");
  const batchNav = timeline.locator(".timeline-batch-nav");
  const details = timeline.locator(".timeline-inspector");
  await expect(batchNav).toBeVisible();
  expect(await timeline.locator("[data-waypoint]").count()).toBeLessThanOrEqual(
    10,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  const trigger = batchNav.locator(".timeline-batch-trigger");
  await expect(trigger).toContainText("Phase 1 · Foundations");

  const lastInBatch1 = timeline.locator("[data-waypoint]").last();
  if (info.project.name === "mobile") {
    await lastInBatch1.tap();
  } else {
    await lastInBatch1.click();
  }
  await expect(details.locator("h3")).toHaveText("Stop 08");
  await expect(
    details.getByRole("button", { name: "Back to start" }),
  ).toHaveCount(0);

  await details.getByRole("button", { name: /^Next\b/ }).click();
  await expect(details.locator("h3")).toHaveText("Stop 09");
  await expect(trigger).toContainText("Phase 2 · Expansion");
  await expect(timeline.locator("[data-waypoint]").first()).toHaveAttribute(
    "aria-current",
    "step",
  );

  await details.getByRole("button", { name: /^Previous\b/ }).click();
  await expect(details.locator("h3")).toHaveText("Stop 08");
  await expect(trigger).toContainText("Phase 1 · Foundations");
  await expect(timeline.locator("[data-waypoint]").last()).toHaveAttribute(
    "aria-current",
    "step",
  );

  await timeline.locator("[data-waypoint]").last().focus();
  await page.keyboard.press("ArrowRight");
  await expect(details.locator("h3")).toHaveText("Stop 09");
  await expect(trigger).toContainText("Phase 2 · Expansion");

  await timeline.locator("[data-waypoint]").first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(details.locator("h3")).toHaveText("Stop 08");
  await expect(trigger).toContainText("Phase 1 · Foundations");

  await batchNav.getByRole("button", { name: "Next phase", exact: true }).click();
  await expect(trigger).toContainText("Phase 2 · Expansion");
  await batchNav.getByRole("button", { name: "Next phase", exact: true }).click();
  await expect(trigger).toContainText("Phase 3 · Polish");
  await expect(
    details.getByRole("button", { name: "Back to start" }),
  ).toHaveCount(0);

  const lastInFinalBatch = timeline.locator("[data-waypoint]").last();
  if (info.project.name === "mobile") {
    await lastInFinalBatch.tap();
  } else {
    await lastInFinalBatch.click();
  }
  await expect(details.locator("h3")).toHaveText("Stop 24");

  const backToStart = details.getByRole("button", { name: "Back to start" });
  await expect(backToStart).toBeVisible();
  await backToStart.click();

  await expect(details.locator("h3")).toHaveText("Stop 01");
  await expect(trigger).toContainText("Phase 1 · Foundations");
  await expect(
    batchNav.getByRole("button", { name: "Previous phase", exact: true }),
  ).toBeDisabled();
});
