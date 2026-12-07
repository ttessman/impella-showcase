import type { StorybookConfig } from "@storybook/react-vite";
const config: StorybookConfig = {
  stories: [
    "../stories/**/*.stories.@(ts|tsx)",
    "../sites/*/stories/**/*.stories.@(ts|tsx)",
  ],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  framework: "@storybook/react-vite",
  staticDirs: [{ from: "../.storybook-public/assets", to: "/assets" }],
  core: { disableTelemetry: true },
  viteFinal(config) {
    return {
      ...config,
      plugins: config.plugins?.filter(
        (plugin) =>
          !(
            plugin &&
            typeof plugin === "object" &&
            "name" in plugin &&
            plugin.name === "site-assets-and-development-routes"
          ),
      ),
      cacheDir: "node_modules/.vite/storybook",
      base: "./",
      build: { ...config.build, sourcemap: false },
    };
  },
};
export default config;
