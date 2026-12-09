// Web Request -> Response for the endpoints, shared by the Vercel functions (api/*.mjs) and the
// dev server (vite.config.mjs). The model client is made here, on the server, so the API key
// never reaches the page. Each request acts as the designer whose Supabase session token it
// carries (Authorization: Bearer <token>); without one, the endpoints refuse it.

import fs from "node:fs";
import { createArtefact, keepInsight, listArtefacts, moveBubble, openLatest, openThread, removeInsight, renameArtefact, startThread, takeTurn } from "./api.mjs";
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

// Answer a request whose body is JSON.
const respondToJson = (request, work) =>
  respond(async () => {
    let body;
    try {
      body = await request.json();
    } catch {
      return { status: 400, body: { error: "The request's body is not JSON." } };
    }
    return work(body);
  });

/** POST /api/turn: the body is the turn request as JSON (see takeTurn in server/api.mjs). */
export const handleTurn = (request) =>
  respondToJson(request, (body) => takeTurn(modelClient(), storeFor(request), body, { knowledge: KNOWLEDGE }));

/** PUT /api/artefact: the body names an Artefact and gives its new name as JSON (see renameArtefact in server/api.mjs). */
export const handleRename = (request) => respondToJson(request, (body) => renameArtefact(storeFor(request), body));

/** POST /api/thread: the body names the Artefact to start a Thread on as JSON (see startThread in server/api.mjs). */
export const handleStart = (request) => respondToJson(request, (body) => startThread(storeFor(request), body));

/** PUT /api/thread: the body is where a Thread's bubble now sits as JSON (see moveBubble in server/api.mjs). */
export const handleMove = (request) => respondToJson(request, (body) => moveBubble(storeFor(request), body));

/** POST /api/insight: the body is the phrase to keep as JSON (see keepInsight in server/api.mjs). */
export const handleKeep = (request) => respondToJson(request, (body) => keepInsight(storeFor(request), body));

/** DELETE /api/insight?id=<id>: remove an Insight. */
export const handleRemove = (request) => respond(() => removeInsight(storeFor(request), new URL(request.url).searchParams.get("id")));
