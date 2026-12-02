// The two endpoints behind the page, as plain functions of (model client, request) so they
// can be tested with a stand-in model. api/*.mjs (Vercel) and the dev server (vite.config.mjs)
// wrap them. Nothing is saved: the page holds the photo, its Anatomy, the marks and the Thread,
// and sends them back with each message.

import sharp from "sharp";
import { normalisePhoto } from "./photo.mjs";
import { readAnatomy, AnatomySchema } from "./anatomy.mjs";
import { runTurn, boxToCircle, TAG } from "./engine.mjs";
import { randomUUID } from "node:crypto";
import { z } from "zod";

// The stored form of an Anatomy: continuity runs both ways (the model doesn't always say so).
function symmetric(anatomy) {
  const pieces = anatomy.pieces.map((p) => ({ ...p, merges_with: [...p.merges_with] }));
  const byId = new Map(pieces.map((p) => [p.id, p]));
  for (const p of pieces) {
    for (const other of p.merges_with) {
      const q = byId.get(other);
      if (q && !q.merges_with.includes(p.id)) q.merges_with.push(p.id);
    }
  }
  return { ...anatomy, pieces };
}

/**
 * Upload: normalise the photo and work out its Anatomy, once.
 * @param {{ messages: { stream: Function } }} client
 * @param {Buffer} bytes  the uploaded image, any common format
 * @returns {Promise<{ status: number, body: object }>}
 *   200: { photo: { b64, width, height }, anatomy }
 */
export async function createArtefact(client, bytes) {
  let photo;
  try {
    photo = await normalisePhoto(bytes);
  } catch {
    return { status: 400, body: { error: "This file is not an image fCrit can read. Try a JPEG, PNG or WebP." } };
  }
  let anatomy;
  try {
    ({ anatomy } = await readAnatomy(client, photo));
  } catch (err) {
    // A reply that is not an Anatomy, or a model that stopped early.
    if (err.usage) return { status: 502, body: { error: "The Artefact's Anatomy could not be worked out.", details: [err.message] } };
    throw err;
  }
  return {
    status: 200,
    body: { photo: { b64: photo.b64, width: photo.width, height: photo.height }, anatomy: symmetric(anatomy) },
  };
}

const THREAD = "Thread 1"; // one Thread until saving starts (ticket 06)

const TurnRequest = z.object({
  photo: z.object({ b64: z.string().min(1), width: z.number().int().positive(), height: z.number().int().positive() }),
  anatomy: AnatomySchema,
  marks: z.array(
    z.object({
      id: z.string().min(1),
      cx: z.number(),
      cy: z.number(),
      r: z.number().positive(),
      author: z.enum(["user", "fcrit"]),
      turn: z.number().int().positive(),
    }),
  ),
  thread: z.array(z.object({ author: z.enum(["user", "fcrit"]), text: z.string() })),
  message: z.string().min(1),
});

const refuse = (error) => ({ status: 400, body: { error } });

/**
 * Turn: one fCrit turn for the user's new message.
 * @param {{ messages: { stream: Function } }} client
 * @param {object} request  what the page sends:
 *   { photo: { b64, width, height }, anatomy, marks: [{ id, cx, cy, r, author, turn }],
 *     thread: [{ author, text }], message }; texts carry marks as {<markId>}
 * @param {{ knowledge: string }} options  the whole Formal Vocabulary
 * @returns {Promise<{ status: number, body: object }>}
 *   200: { turn: { author: "fcrit", text, marks: [{ id, cx, cy, r, author: "fcrit", turn }] } }
 */
export async function takeTurn(client, request, { knowledge }) {
  const checked = TurnRequest.safeParse(request);
  if (!checked.success) return refuse(`Not a turn request: ${checked.error.issues[0].path.join(".")} ${checked.error.issues[0].message}`);
  const body = checked.data;
  const sent = new Set(body.marks.map((m) => m.id));
  for (const text of [...body.thread.map((t) => t.text), body.message]) {
    for (const [, id] of text.matchAll(TAG)) if (!sent.has(id)) return refuse(`The message points at mark ${id}, which is not on the canvas.`);
  }

  const data = Buffer.from(body.photo.b64, "base64");
  // The page sends back the photo upload returned; anything else would put fCrit's boxes in another pixel frame.
  const meta = await sharp(data).metadata().catch(() => null);
  if (meta?.format !== "jpeg" || meta.width !== body.photo.width || meta.height !== body.photo.height) {
    return refuse("The photo is not the one the upload returned. Upload it again.");
  }
  const photo = { data, b64: body.photo.b64, mediaType: "image/jpeg", width: body.photo.width, height: body.photo.height };
  const marks = body.marks.map((m) => ({ ...m, thread: THREAD, insights: [] }));
  let turn;
  try {
    ({ turn } = await runTurn(client, { photo, anatomy: body.anatomy, knowledge, marks, thread: body.thread, message: body.message }));
  } catch (err) {
    // A reply that breaks the turn contract (err.errors), or a model that stopped early.
    if (err.errors || err.usage) {
      return { status: 502, body: { error: "fCrit's reply could not be used.", details: err.errors ?? [err.message] } };
    }
    throw err;
  }

  const turnNo = body.thread.length + 2;
  const made = turn.new_marks.map((m) => ({ id: randomUUID(), ...boxToCircle(m.box), author: "fcrit", turn: turnNo }));
  const idOf = new Map(turn.new_marks.map((m, i) => [m.id, made[i].id]));
  const text = turn.text.replace(TAG, (whole, t) => (idOf.has(t) ? `{${idOf.get(t)}}` : whole));
  return { status: 200, body: { turn: { author: "fcrit", text, marks: made } } };
}
