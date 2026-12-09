// The store's transport (server/store.mjs) behind Supabase's API, acting as the designer whose
// session token the page sent. It uses the project's public (anon or publishable) key, never a
// service key, so row-level security applies to everything it reads and writes.

import { createClient } from "@supabase/supabase-js";

/** The project's URL and public key, shared with the page (VITE_ variables reach its build). */
export function supabaseConfig() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are not set. Set them in the Vercel project, or in .env locally.");
  }
  return { url, key };
}

/**
 * @param {{ url: string, key: string, token: string | null }} options  token: the session's access token
 */
export function supabaseTransport({ url, key, token }) {
  const sb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : {},
  });
  const fail = (what, error) => {
    throw new Error(`${what}: ${error.message}`);
  };
  // Storage answers a missing object with 404, or with 400 and a statusCode of "404" in the body.
  const missing = (error) => error.status === 404 || String(error.statusCode) === "404";
  let user;
  return {
    async userId() {
      if (!token) return null;
      // Asks Supabase Auth, so a forged or expired token is refused.
      user ??= sb.auth.getUser(token).then(({ data, error }) => (error ? null : data.user.id));
      return user;
    },
    async rpc(name, args) {
      const { data, error } = await sb.rpc(name, args);
      if (error) fail(name, error);
      return data;
    },
    async putPhoto(path, bytes) {
      const { error } = await sb.storage.from("photos").upload(path, bytes, { contentType: "image/jpeg" });
      if (error) fail("saving the photo", error);
    },
    async getPhoto(path) {
      const { data, error } = await sb.storage.from("photos").download(path);
      if (error && missing(error)) throw Object.assign(new Error(`No photo at ${path}`), { notFound: true });
      if (error) fail("reading the photo", error);
      return Buffer.from(await data.arrayBuffer());
    },
  };
}
