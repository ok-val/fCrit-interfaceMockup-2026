// Web Request -> Response for the two endpoints, shared by the Vercel functions (api/*.mjs)
// and the dev server (vite.config.mjs). The model client is made here, on the server, so the
// API key never reaches the page.

import fs from "node:fs";
import { createArtefact, takeTurn } from "./api.mjs";
import { createModelClient } from "./model.mjs";
import { createStandInClient } from "./stand-in-model.mjs";

const KNOWLEDGE = fs.readFileSync(new URL("../knowledge/formal-vocabulary.md", import.meta.url), "utf8");

// FCRIT_STAND_IN=1 swaps the model for a free stand-in, for trying the page locally.
const modelClient = () =>
  process.env.FCRIT_STAND_IN === "1" ? createStandInClient() : createModelClient("Set it in the Vercel project, or in .env locally.");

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
  respond(async () => createArtefact(modelClient(), Buffer.from(await request.arrayBuffer())));

/** POST /api/turn: the body is the turn request as JSON (see takeTurn in lib/api.mjs). */
export const handleTurn = (request) =>
  respond(async () => {
    let body;
    try {
      body = await request.json();
    } catch {
      return { status: 400, body: { error: "Not a turn request: the body is not JSON." } };
    }
    return takeTurn(modelClient(), body, { knowledge: KNOWLEDGE });
  });
