import { createServer as createHttpServer } from "node:http";
import { createServer as createViteServer } from "vite";

/** One public development port, with an isolated Vite graph/HMR channel per site. */
export async function startDevelopment(sites, port) {
  if (!sites.length) throw Error("No sites registered");
  const servers = [];
  const http = createHttpServer((request, response) => {
    const path = (request.url ?? "/").split("?")[0];
    if (path === "/") {
      response.writeHead(302, { Location: sites[0].basePath });
      response.end();
      return;
    }
    if (path === "/storybook" || path.startsWith("/storybook/")) {
      response.writeHead(302, {
        Location: `http://127.0.0.1:6006/${request.url.replace(/^\/storybook\/?/, "")}`,
      });
      response.end();
      return;
    }
    const index = sites.findIndex(
      (site) =>
        path === site.basePath.slice(0, -1) || path.startsWith(site.basePath),
    );
    if (index >= 0 && servers[index]) {
      servers[index].middlewares(request, response, () => {
        response.statusCode = 404;
        response.end("Not found");
      });
      return;
    }
    response.statusCode = 404;
    response.end("Site not selected");
  });
  async function close() {
    await Promise.allSettled(servers.map((server) => server.close()));
    http.closeAllConnections();
    if (http.listening)
      await new Promise((resolve, reject) =>
        http.close((error) => (error ? reject(error) : resolve())),
      );
  }
  try {
    for (const site of sites) {
      servers.push(
        await createViteServer({
          mode: `site-${site.id}`,
          server: {
            host: "127.0.0.1",
            port,
            middlewareMode: true,
            ws: { server: http, clientPort: port },
          },
        }),
      );
    }
    await new Promise((resolve, reject) => {
      http.once("error", reject);
      http.listen(port, "127.0.0.1", resolve);
    });
    return { close, servers, port: http.address().port };
  } catch (error) {
    await close();
    throw error;
  }
}
