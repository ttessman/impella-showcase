import { defineConfig } from "@playwright/test";
import type { Project } from "@playwright/test";
import { registeredSites, siteSettings } from "./tooling/sites.mjs";
const sites = [...(await registeredSites()), await siteSettings("fixture")];
const sizes = [
  { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
  { name: "tablet", use: { viewport: { width: 820, height: 1180 } } },
  {
    name: "mobile",
    use: {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    },
  },
];
const projects: Project[] = sites.flatMap((site, siteIndex) =>
  sizes.map((size) => ({
    name: siteIndex === 0 ? size.name : `${site.id}-${size.name}`,
    testMatch: [
      "tests/shared/site.spec.ts",
      `sites/${site.id}/tests/**/*.spec.ts`,
      ...(siteIndex === 0
        ? [
            "tests/shared/storybook.spec.ts",
            "tests/shared/timeline-windowing.spec.ts",
          ]
        : []),
    ],
    metadata: { siteId: site.id, basePath: site.basePath },
    use: { ...size.use, baseURL: `http://127.0.0.1:4173${site.basePath}` },
  })),
);
export default defineConfig({
  testDir: ".",
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  use: { channel: "chrome", trace: "retain-on-failure" },
  webServer: {
    command: "npm run preview -- --port 4173 --strictPort",
    url: `http://127.0.0.1:4173${sites[0].basePath}`,
    reuseExistingServer: false,
  },
  projects,
});
