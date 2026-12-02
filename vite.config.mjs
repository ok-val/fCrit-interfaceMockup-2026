// The dev server also answers /api/artefact and /api/turn with the same handlers Vercel runs
// (lib/http.mjs), so `npm run dev` is the whole app locally. Keys come from .env.
//   npm run dev              uses the real model (paid)
//   npm run dev:stand-in     uses a free stand-in model

import { defineConfig, loadEnv } from "vite";

const ROUTES = { "/api/artefact": "handleUpload", "/api/turn": "handleTurn" };

function apiRoutes() {
  return {
    name: "fcrit-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const route = ROUTES[req.url.split("?")[0]];
        if (!route || req.method !== "POST") return next();
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const http = await server.ssrLoadModule("/lib/http.mjs");
        const response = await http[route](new Request(`http://localhost${req.url}`, { method: "POST", headers: req.headers, body: Buffer.concat(chunks) }));
        res.statusCode = response.status;
        response.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(Buffer.from(await response.arrayBuffer()));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), ""))) process.env[k] ??= v;
  if (mode === "stand-in") process.env.FCRIT_STAND_IN = "1";
  return { plugins: [apiRoutes()] };
});
