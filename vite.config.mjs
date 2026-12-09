// The dev server also answers /api/artefact (POST, GET, PUT), /api/artefacts, /api/turn, /api/thread (POST, PUT) and /api/insight (POST, DELETE) with the same handlers Vercel runs
// (server/http.mjs), so `npm run dev` is the whole app locally. Keys come from .env, and sign-in
// goes to the Supabase project named there.
//   npm run dev              uses the real model (paid)
//   npm run dev:stand-in     uses a free stand-in model

import { defineConfig, loadEnv } from "vite";

const ROUTES = { "POST /api/artefact": "handleUpload", "GET /api/artefact": "handleOpen", "PUT /api/artefact": "handleRename", "GET /api/artefacts": "handleList", "POST /api/turn": "handleTurn", "POST /api/thread": "handleStart", "PUT /api/thread": "handleMove", "POST /api/insight": "handleKeep", "DELETE /api/insight": "handleRemove" };

function apiRoutes() {
  return {
    name: "fcrit-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const route = ROUTES[`${req.method} ${req.url.split("?")[0]}`];
        if (!route) return next();
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const http = await server.ssrLoadModule("/server/http.mjs");
        const response = await http[route](new Request(`http://localhost${req.url}`, { method: req.method, headers: req.headers, body: req.method === "GET" ? undefined : Buffer.concat(chunks) }));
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
