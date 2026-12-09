// A Supabase stand-in for tests: the real migrations in PGlite (Postgres in WebAssembly), with
// invited testers, and the store transport (server/store.mjs) acting as one of them. Every call
// runs as the authenticated role with that tester's id in the JWT claims, so row-level security
// applies as it does behind Supabase's API. A null token is an anonymous visitor.

import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

const read = (url) => fs.readFileSync(url, "utf8");
const MIGRATIONS = new URL("../../supabase/migrations/", import.meta.url);

/** A fresh database with the shim and every migration applied. */
export async function createTestDb() {
  const db = new PGlite();
  await db.exec(read(new URL("./supabase-shim.sql", import.meta.url)));
  for (const file of fs.readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(read(new URL(file, MIGRATIONS)));
  }
  return db;
}

/** An invited tester: a row in auth.users. Their token here is their id. */
export async function invite(db, email = `${randomUUID()}@example.com`) {
  const id = randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, email]);
  return id;
}

/** Run fn(tx) as the given tester, or as an anonymous visitor for null. */
export async function asTester(db, userId, fn) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    const claims = userId ? { sub: userId, role: "authenticated" } : { role: "anon" };
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    return fn(tx);
  });
}

/** The store transport (see server/store.mjs) over the test database, signed in with token. */
export function testTransport(db, token) {
  return {
    async userId() {
      if (!token) return null;
      const { rows } = await db.query("select id from auth.users where id::text = $1", [token]);
      return rows[0]?.id ?? null;
    },
    async rpc(name, args) {
      const keys = Object.keys(args);
      const params = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
      const sql = `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as result`;
      const { rows } = await asTester(db, token, (tx) => tx.query(sql, params));
      return rows[0].result;
    },
    async putPhoto(path, bytes) {
      await asTester(db, token, (tx) => tx.query("insert into storage.objects (bucket_id, name, data) values ('photos', $1, $2)", [path, bytes]));
    },
    async getPhoto(path) {
      const { rows } = await asTester(db, token, (tx) =>
        tx.query("select data from storage.objects where bucket_id = 'photos' and name = $1", [path]),
      );
      if (!rows.length) throw Object.assign(new Error(`No photo at ${path}`), { notFound: true });
      return Buffer.from(rows[0].data);
    },
  };
}
