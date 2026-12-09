// npm run dev:offline: the whole page with no Supabase project and no model spend. This script
// starts a Supabase stand-in on :54399 and then the dev server with the free stand-in model,
// pointed at it. The stand-in answers the few Auth calls supabase-js makes (otp, verify, user,
// logout) and runs RPC and Storage against the real migrations in PGlite (server/testing/test-db.mjs),
// as the signed-in tester, so row-level security applies. Nothing is kept after it stops.
// Invited: ann@example.com and ben@example.com. The emailed code is always 123456.
import http from "node:http";
import { spawn } from "node:child_process";
import { createTestDb, invite, testTransport } from "../server/testing/test-db.mjs";

const PORT = Number(process.env.STAND_IN_PORT ?? 54399); // another port, if two run at once
const db = await createTestDb();
const users = new Map();
for (const email of ["ann@example.com", "ben@example.com"]) users.set(email, await invite(db, email));

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwtFor = (id) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const idFrom = (req) => {
  const t = req.headers.authorization?.split(" ")[1];
  try {
    return JSON.parse(Buffer.from(t.split(".")[1], "base64url")).sub;
  } catch {
    return null;
  }
};
const userJson = (id) => ({ id, aud: "authenticated", role: "authenticated", email: [...users].find(([, v]) => v === id)?.[0], app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });

http
  .createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*");
    res.setHeader("Access-Control-Allow-Methods", "*");
    if (req.method === "OPTIONS") return res.end();
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks);
    const json = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const url = new URL(req.url, "http://x");
    try {
      if (url.pathname === "/auth/v1/otp") {
        const { email, create_user } = JSON.parse(raw);
        if (!users.has(email) && create_user === false) return json(422, { code: 422, error_code: "otp_disabled", msg: "Signups not allowed for otp" });
        return json(200, {});
      }
      if (url.pathname === "/auth/v1/verify") {
        const { email, token } = JSON.parse(raw);
        if (!users.has(email) || token !== "123456") return json(403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });
        const id = users.get(email);
        return json(200, { access_token: jwtFor(id), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "r", user: userJson(id) });
      }
      if (url.pathname === "/auth/v1/user") {
        const id = idFrom(req);
        return id ? json(200, userJson(id)) : json(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
      }
      if (url.pathname === "/auth/v1/logout") return json(204, {});
      const t = testTransport(db, idFrom(req));
      const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
      if (rpc) {
        try {
          return json(200, await t.rpc(rpc[1], raw.length ? JSON.parse(raw) : {}));
        } catch (err) {
          return json(400, { code: "P0001", message: err.message });
        }
      }
      const obj = url.pathname.match(/^\/storage\/v1\/object\/(?:authenticated\/)?photos\/(.+)$/);
      if (obj) {
        if (req.method === "POST" || req.method === "PUT") {
          await t.putPhoto(obj[1], raw);
          return json(200, { Key: `photos/${obj[1]}` });
        }
        let data;
        try {
          data = await t.getPhoto(obj[1]);
        } catch (err) {
          if (err.notFound) return json(404, { statusCode: "404", error: "not_found", message: "Object not found" });
          throw err;
        }
        res.writeHead(200, { "Content-Type": "image/jpeg" });
        return res.end(data);
      }
      json(404, { message: `stand-in has no ${url.pathname}` });
    } catch (err) {
      console.error(err);
      json(500, { message: err.message });
    }
  })
  .listen(PORT, () => {
    console.log(`Supabase stand-in on :${PORT}. Sign in as ann@example.com or ben@example.com with code 123456.`);
    const env = { ...process.env, VITE_SUPABASE_URL: `http://localhost:${PORT}`, VITE_SUPABASE_ANON_KEY: "stand-in" };
    spawn("npx", ["vite", "--mode", "stand-in", ...process.argv.slice(2)], { stdio: "inherit", env, shell: true }).on("exit", (code) => process.exit(code ?? 0));
  });
