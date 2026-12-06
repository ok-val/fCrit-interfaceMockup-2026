// Web Request -> Response for the endpoints, shared by the Vercel functions (api/*.mjs) and the
// dev server (vite.config.mjs). The model client is made here, on the server, so the API key
// never reaches the page. Each request acts as the designer whose Supabase session token it
// carries (Authorization: Bearer <token>); without one, the endpoints refuse it.

import fs from "node:fs";
import { createArtefact, listArtefacts, openLatest, openThread, takeTurn } from "./api.mjs";
import { createModelClient } from "./model.mjs";
import { createStandInClient } from "./stand-in-model.mjs";
import { createStore } from "./store.mjs";
import { supabaseConfig, supabaseTransport } from "./supabase.mjs";

const KNOWLEDGE = fs.readFileSync(new URL("../knowledge/formal-vocabulary.md", import.meta.url), "utf8");

// FCRIT_STAND_IN=1 swaps the model for a free stand-in, for trying the page locally.
const modelClient = () =>
  process.env.FCRIT_STAND_IN === "1" ? createStandInClient() : createModelClient("Set it in the Vercel project, or in .env locally.");

function storeFor(request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1] ?? null;
  return createStore(supabaseTransport({ ...supabaseConfig(), token }));
}

async function respond(work) {
  try {
    const { status, body } = await work();
    return Response.json(body, { status });
  } catch (err) {
    console.error(err);
    return Response.json({ error: `Something went wrong on the server: ${err.message}` }, { status: 500 });
  }
}

/** POST /api/artefact: the body is the image file's bytes. */
export const handleUpload = (request) =>
  respond(async () => createArtefact(modelClient(), storeFor(request), Buffer.from(await request.arrayBuffer())));

/**
 * GET /api/artefact: the Thread to show when the page loads, or, with ?thread=<id>, that Thread
 * (an Artefact picked from the list).
 */
export const handleOpen = (request) => {
  const threadId = new URL(request.url).searchParams.get("thread");
  return respond(() => {
    const store = storeFor(request);
    return threadId === null ? openLatest(store) : openThread(store, threadId);
  });
};

/** GET /api/artefacts: the designer's Artefacts, most recently used first. */
export const handleList = (request) => respond(() => listArtefacts(storeFor(request)));

/** POST /api/turn: the body is the turn request as JSON (see takeTurn in lib/api.mjs). */
export const handleTurn = (request) =>
  respond(async () => {
    let body;
    try {
      body = await request.json();
    } catch {
      return { status: 400, body: { error: "Not a turn request: the body is not JSON." } };
    }
    return takeTurn(modelClient(), storeFor(request), body, { knowledge: KNOWLEDGE });
  });
