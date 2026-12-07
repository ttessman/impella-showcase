import type { UserConfig } from "vite";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { siteSettings, selectedAsset, root } from "./tooling/sites.mjs";

export default defineConfig(async ({ mode }): Promise<UserConfig> => {
  const site = await siteSettings(
    mode.startsWith("site-") ? mode.slice(5) : process.env.SITE_ID,
  );
  return {
    plugins: [
      react(),
      {
        name: "site-assets-and-development-routes",
        async transformIndexHtml(html) {
          const page = JSON.parse(
            await readFile(resolve(root, site.directory, "page.json"), "utf8"),
          );
          const escape = (value: string) =>
            value.replace(
              /[&<>"']/g,
              (character) =>
                ({
                  "&": "&amp;",
                  "<": "&lt;",
                  ">": "&gt;",
                  '"': "&quot;",
                  "'": "&#39;",
                })[character]!,
            );
          return html
            .replace(
              /<!-- portfolio:metadata -->[\s\S]*?<!-- \/portfolio:metadata -->/,
              `<!-- portfolio:metadata --><title>${escape(page.metadata.identity.title)}</title><meta name="description" content="${escape(page.metadata.identity.description)}"><!-- /portfolio:metadata -->`,
            )
            .replace(
              "%SITE_FAVICON%",
              `${site.basePath}${site.favicon.slice(1)}`,
            )
            .replace("%SITE_ID%", site.id);
        },
        configureServer(server) {
          server.middlewares.use(async (request, response, next) => {
            const url = request.url ?? "";
            const path = url.split("?")[0];
            if (path === "/") {
              response.writeHead(302, { Location: site.basePath });
              response.end();
              return;
            }
            if (path === "/storybook" || path.startsWith("/storybook/")) {
              response.writeHead(302, {
                Location: `http://127.0.0.1:6006/${url.replace(/^\/storybook\/?/, "")}`,
              });
              response.end();
              return;
            }
            const local = path.startsWith(site.basePath)
              ? path.slice(site.basePath.length - 1)
              : path;
            if (!local.startsWith("/assets/")) return next();
            try {
              const file = selectedAsset(site, decodeURIComponent(local));
              if (!file || !(await stat(file)).isFile()) {
                response.statusCode = 404;
                response.end();
                return;
              }
              const extension = file.split(".").pop();
              const types: Record<string, string> = {
                svg: "image/svg+xml",
                png: "image/png",
                webp: "image/webp",
                jpg: "image/jpeg",
              };
              response.setHeader(
                "Content-Type",
                types[extension ?? ""] ?? "application/octet-stream",
              );
              response.end(await readFile(file));
            } catch {
              response.statusCode = 404;
              response.end();
            }
          });
        },
      },
    ],
    resolve: {
      alias: {
        "@site": resolve(root, site.directory, "site.config.ts"),
        "@site-styles": resolve(root, site.directory, "styles.css"),
      },
    },
    cacheDir: resolve(
      root,
      "node_modules/.vite/sites",
      site.id,
      process.env.NODE_ENV ?? "development",
    ),
    server: {
      watch: { ignored: ["**/storybook-static/**", "**/.storybook-public/**"] },
    },
    publicDir: false,
    base: site.basePath,
    build: { sourcemap: false, outDir: "dist" },
  };
});
