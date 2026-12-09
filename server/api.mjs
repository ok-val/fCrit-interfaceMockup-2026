// The endpoints behind the page, as plain functions of (model client, store, request) so they
// can be tested with a stand-in model and a test database. api/*.mjs (Vercel) and the dev
// server (vite.config.mjs) wrap them. The store (server/store.mjs) runs as the signed-in designer:
// an unsigned request is refused, and row-level security keeps each designer to their own work.
// The page gets a Thread as a ThreadView: never the Anatomy, which stays on the server.

import { jpegDataUrl, makeThumbnail, normalisePhoto } from "./photo.mjs";
import { readAnatomy } from "./anatomy.mjs";
import { runTurn, boxToCircle } from "./engine.mjs";
import { markIds, renameMarks } from "../shared/turn-text.mjs";
import { checkName } from "../shared/artefact-name.mjs";
import { settle, workingAnatomy } from "./disagreements.mjs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { DAILY_TURN_LIMIT, LIMIT_REACHED, startOfDay } from "./daily-limit.mjs";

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

const UNSIGNED = { status: 401, body: { error: "Sign in to use fCrit." } };
const refuse = (error) => ({ status: 400, body: { error } });
const NO_THREAD = { status: 404, body: { error: "There is no such Thread among your Artefacts." } };

/**
 * What the page shows of one Thread, in the conversation or in its bubble.
 * @typedef {import("./store.mjs").StoredThread & {
 *   insights: Array<{ id: string, turn: number, start: number, end: number, phrase: string,
 *     author: "user" | "fcrit", keptAt: string }> }} BubbleView
 *   insights: the Thread's own, oldest kept first
 *
 * What the page shows of an opened Thread: the Thread, its Artefact with every mark on it, and the
 * Artefact's other Threads.
 * @typedef {BubbleView & { artefactId: string, photo: { b64: string, width: number, height: number },
 *   marks: Array<{ id: string, cx: number, cy: number, r: number, author: "user" | "fcrit", thread: number, turn: number }>,
 *   otherThreads: BubbleView[] }} ThreadView
 */
const bubbleView = (thread, insights) => ({
  ...thread,
  insights: insights
    .filter((i) => i.thread === thread.n)
    .map(({ id, turn, start, end, phrase, author, keptAt }) => ({ id, turn, start, end, phrase, author, keptAt })),
});

const view = (t) => {
  const threads = t.threads.map((thread) => bubbleView(thread, t.insights));
  return {
    ...threads.find((thread) => thread.threadId === t.threadId),
    artefactId: t.artefactId,
    photo: { b64: t.photo.b64, width: t.photo.width, height: t.photo.height },
    marks: t.marks,
    otherThreads: threads.filter((thread) => thread.threadId !== t.threadId),
  };
};

/**
 * Upload: normalise the photo, work out its Anatomy once, and save it as a new Artefact.
 * @param {{ messages: { stream: Function } }} client
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @param {Buffer} bytes  the uploaded image, any common format
 * @returns {Promise<{ status: number, body: object }>}  200: { thread: ThreadView }, its first, empty Thread
 */
export async function createArtefact(client, store, bytes) {
  if (!(await store.userId())) return UNSIGNED;
  let photo;
  try {
    photo = await normalisePhoto(bytes);
  } catch {
    return refuse("This file is not an image fCrit can read. Try a JPEG, PNG or WebP.");
  }
  let anatomy;
  try {
    ({ anatomy } = await readAnatomy(client, photo));
  } catch (err) {
    // A reply that is not an Anatomy, or a model that stopped early.
    if (err.usage) return { status: 502, body: { error: "The Artefact's Anatomy could not be worked out.", details: [err.message] } };
    throw err;
  }
  const threadId = await store.createArtefact({ photo, thumbnail: await makeThumbnail(photo.data), anatomy: symmetric(anatomy) });
  return { status: 200, body: { thread: view(await store.openThread(threadId)) } };
}

/**
 * The Artefact list: the designer's Artefacts, most recently used first, each with the Thread
 * that opens it, its name and its thumbnail. Of its Anatomy, only the kind leaves the server,
 * in the name of an Artefact not yet given one.
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @returns {Promise<{ status: number, body: { artefacts: Array<{ artefactId: string, threadId: string,
 *   lastUsed: string, name: string, thumbnail: string | null }> } }>}
 *   lastUsed: an ISO time, the latest turn or else the upload; thumbnail: a JPEG data URL, ready for an img's src
 */
export async function listArtefacts(store) {
  if (!(await store.userId())) return UNSIGNED;
  const list = await store.listArtefacts();
  const artefacts = await Promise.all(
    list.map(async ({ artefactId, threadId, lastUsed, name, kind }) => ({
      artefactId,
      threadId,
      lastUsed: lastUsed.toISOString(),
      name: name ?? untitled(kind),
      thumbnail: await thumbnailOf(store, artefactId).then((jpeg) => (jpeg ? jpegDataUrl(jpeg) : null)),
    })),
  );
  return { status: 200, body: { artefacts } };
}

const RenameRequest = z.object({ artefactId: z.uuid(), name: z.string() });

/**
 * Name an Artefact, as shown on its tile in the Artefact list.
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @param {object} request  { artefactId, name }: the name is saved trimmed (shared/artefact-name.mjs)
 * @returns {Promise<{ status: number, body: { artefactId: string, name: string } | { error: string } }>}
 *   400 for a name that is empty after trimming, or too long; 404 when the Artefact isn't among the designer's own
 */
export async function renameArtefact(store, request) {
  if (!(await store.userId())) return UNSIGNED;
  const checked = RenameRequest.safeParse(request);
  if (!checked.success) return refuse("That is not an Artefact and a name.");
  const { artefactId } = checked.data;
  const { name, error } = checkName(checked.data.name);
  if (error) return refuse(error);
  if (!(await store.renameArtefact(artefactId, name))) return { status: 404, body: { error: "There is no such Artefact among yours." } };
  return { status: 200, body: { artefactId, name } };
}

// The name of an Artefact not yet given one: "Untitled Side Table" for a side table, and just
// "Untitled" when its Anatomy names no kind.
const untitled = (kind) => (kind?.trim() ? `Untitled ${titleCase(kind.trim())}` : "Untitled");

// Each word with a capital, a hyphenated one too: "side table" → "Side Table", "t-shirt" → "T-Shirt".
const titleCase = (words) => words.replace(/(^|[\s-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());

// An Artefact's saved thumbnail. One uploaded before thumbnails were made has none, so it gets one
// made from its photo and saved, once. If even that fails, its tile goes without (null). So does
// one whose saved thumbnail can't be read for another reason: it is left as it is, not remade.
async function thumbnailOf(store, artefactId) {
  let saved;
  try {
    saved = await store.thumbnail(artefactId);
  } catch (err) {
    console.error(`Thumbnail for Artefact ${artefactId} not read: ${err.message}`);
    return null;
  }
  if (saved) return saved;
  let made;
  try {
    made = await makeThumbnail(await store.photo(artefactId));
  } catch (err) {
    console.error(`No thumbnail for Artefact ${artefactId}: ${err.message}`);
    return null;
  }
  // Another list load may have saved it first; this one shows the thumbnail it made all the same.
  await store.saveThumbnail(artefactId, made).catch((err) => console.error(`Thumbnail for Artefact ${artefactId} not saved: ${err.message}`));
  return made;
}

/**
 * Open: the Thread to show when the page loads (the designer's most recently used Artefact), or null.
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @returns {Promise<{ status: number, body: { thread: ThreadView | null } }>}
 */
export async function openLatest(store) {
  if (!(await store.userId())) return UNSIGNED;
  const threadId = await store.latestThreadId();
  return { status: 200, body: { thread: threadId ? view(await store.openThread(threadId)) : null } };
}

/**
 * Open a chosen Thread, such as an Artefact picked from the list.
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @param {string} threadId
 * @returns {Promise<{ status: number, body: { thread: ThreadView } | { error: string } }>}
 *   404 when the Thread isn't among the designer's own
 */
export async function openThread(store, threadId) {
  if (!(await store.userId())) return UNSIGNED;
  if (!z.uuid().safeParse(threadId).success) return refuse("That is not a Thread.");
  const thread = await store.openThread(threadId);
  if (!thread) return NO_THREAD;
  return { status: 200, body: { thread: view(thread) } };
}

const StartRequest = z.object({ artefactId: z.uuid() });

/**
 * Start another Thread on an Artefact. If one on it has no turns yet, that one is given back.
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @param {object} request  { artefactId }
 * @returns {Promise<{ status: number, body: { thread: BubbleView } | { error: string } }>}
 *   404 when the Artefact isn't among the designer's own
 */
export async function startThread(store, request) {
  if (!(await store.userId())) return UNSIGNED;
  const checked = StartRequest.safeParse(request);
  if (!checked.success) return refuse("That is not an Artefact.");
  const started = await store.startThread(checked.data.artefactId);
  if (!started) return { status: 404, body: { error: "There is no such Artefact among yours." } };
  return { status: 200, body: { thread: bubbleView(started, []) } };
}

const Place = z.number().min(-100_000).max(100_000);
const MoveRequest = z.object({ threadId: z.uuid(), x: Place, y: Place });

/**
 * Keep where a Thread's bubble was dragged to on the Insight Canvas.
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @param {object} request  { threadId, x, y }: in pixels of the photo from its top-left corner
 * @returns {Promise<{ status: number, body: { threadId: string } | { error: string } }>}
 *   404 when the Thread isn't among the designer's own
 */
export async function moveBubble(store, request) {
  if (!(await store.userId())) return UNSIGNED;
  const checked = MoveRequest.safeParse(request);
  if (!checked.success) return refuse("That is not a place for a bubble.");
  if (!(await store.moveBubble(checked.data))) return NO_THREAD;
  return { status: 200, body: { threadId: checked.data.threadId } };
}

// Mark ids are lower-case UUIDs, as Postgres writes them, so a tag always matches its saved mark.
const MarkId = z.uuid().regex(/^[0-9a-f-]+$/, "must be lower-case");
const TurnRequest = z.object({
  threadId: z.uuid(),
  message: z.string().min(1),
  marks: z.array(z.object({ id: MarkId, cx: z.number(), cy: z.number(), r: z.number().positive() })),
});

/**
 * Turn: save the user's message and the circles first made for it, ask fCrit, and save its turn.
 * @param {{ messages: { stream: Function } }} client
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @param {object} request  what the page sends: { threadId, message, marks: [{ id, cx, cy, r }] },
 *   marks being the circles first used in this message; the message carries marks as {<markId>},
 *   these or any mark already on the Artefact
 * @param {{ knowledge: string, now?: Date }} options  the whole Formal Vocabulary, and the current
 *   time, which the daily turn limit counts from (tests set it)
 * @returns {Promise<{ status: number, body: object }>}
 *   200: { userTurn, turn }, each { n, author, text, marks: [{ id, cx, cy, r, author, thread, turn }] }
 *   429: { error }: the daily turn limit is reached; nothing is saved and the model is not called
 *   502: { error, details, userTurn }: fCrit's reply broke the turn contract
 *   500: { error, userTurn }: something else failed after the user's turn was saved
 *   Once the user's turn is saved, every answer carries it, so the page keeps it on screen.
 */
export async function takeTurn(client, store, request, { knowledge, now = new Date() }) {
  if (!(await store.userId())) return UNSIGNED;
  const checked = TurnRequest.safeParse(request);
  if (!checked.success) return refuse(`Not a turn request: ${checked.error.issues[0].path.join(".")} ${checked.error.issues[0].message}`);
  const { threadId, message, marks: newMarks } = checked.data;

  const thread = await store.openThread(threadId);
  if (!thread) return NO_THREAD;
  const onArtefact = new Set(thread.marks.map((m) => m.id));
  const used = new Set(markIds(message));
  for (const m of newMarks) {
    if (onArtefact.has(m.id)) return refuse(`Mark ${m.id} is already on the Artefact.`);
    if (!used.has(m.id)) return refuse(`Mark ${m.id} is sent with the message but not in it.`);
  }
  const newIds = new Set(newMarks.map((m) => m.id));
  for (const id of used) if (!onArtefact.has(id) && !newIds.has(id)) return refuse(`The message points at mark ${id}, which is not on the Artefact.`);

  // The daily turn limit: checked before anything is saved, so the message can be sent tomorrow.
  if ((await store.fcritTurnsSince(startOfDay(now))) >= DAILY_TURN_LIMIT) return { status: 429, body: { error: LIMIT_REACHED } };

  const marksOf = (n, author, list) => list.map((m) => ({ id: m.id, cx: m.cx, cy: m.cy, r: m.r, author, thread: thread.threadN, turn: n }));
  const userN = await store.saveTurn(threadId, { author: "user", text: message, marks: newMarks });
  const userTurn = { n: userN, author: "user", text: message, marks: marksOf(userN, "user", newMarks) };

  try {
    // A mark's Insights are its turns' kept phrases; the same words kept twice are said once.
    const insightsOf = (id) => [...new Set(thread.insights.filter((i) => i.marks.includes(id)).map((i) => i.phrase))];
    const marks = [...thread.marks, ...userTurn.marks].map((m) => ({ ...m, thread: `Thread ${m.thread}`, insights: insightsOf(m.id) }));
    let turn;
    try {
      ({ turn } = await runTurn(client, { photo: thread.photo, anatomy: workingAnatomy(thread.anatomy, thread.claims), knowledge, marks, thread: thread.turns, message }));
    } catch (err) {
      // A reply that breaks the turn contract (err.errors), or a model that stopped early.
      if (err.errors || err.usage) {
        return { status: 502, body: { error: "fCrit's reply could not be used.", details: err.errors ?? [err.message], userTurn } };
      }
      throw err;
    }

    const made = turn.new_marks.map((m) => ({ id: randomUUID(), ...boxToCircle(m.box) }));
    const idOf = new Map(turn.new_marks.map((m, i) => [m.id, made[i].id]));
    const text = renameMarks(turn.text, (tag) => idOf.get(tag));
    // A circle of the user's own in the message, new or existing, is how they show what they dispute.
    const circled = [...thread.marks, ...userTurn.marks].some((m) => m.author === "user" && used.has(m.id));
    const claims = settle(thread.anatomy, thread.claims, turn.heard, { circled });
    const n = await store.saveFcritTurn(threadId, { text, marks: made, claims, userTurn: userN });
    return { status: 200, body: { userTurn, turn: { n, author: "fcrit", text, marks: marksOf(n, "fcrit", made) } } };
  } catch (err) {
    console.error(err);
    return { status: 500, body: { error: `fCrit could not answer: ${err.message}. Your message is saved; write again to carry on.`, userTurn } };
  }
}

const KeepRequest = z.object({
  id: z.uuid(),
  threadId: z.uuid(),
  turn: z.number().int().positive(),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
});

/**
 * Keep a phrase the designer highlighted in a turn as an Insight.
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @param {object} request  { id, threadId, turn, start, end }: a new id, and the phrase's span in
 *   the turn's text, in characters as [...text] counts them
 * @returns {Promise<{ status: number, body: { id: string } | { error: string } }>}
 *   404 when the turn isn't among the designer's own
 */
export async function keepInsight(store, request) {
  if (!(await store.userId())) return UNSIGNED;
  const checked = KeepRequest.safeParse(request);
  if (!checked.success) return refuse("That is not a phrase in a turn.");
  const kept = await store.keepInsight(checked.data);
  if (!kept) return { status: 404, body: { error: "There is no such turn in your Threads." } };
  if (kept.refused) return refuse(kept.refused);
  return { status: 200, body: { id: kept.id } };
}

/**
 * Remove an Insight, such as one highlighted by mistake.
 * @param {ReturnType<typeof import("./store.mjs").createStore>} store
 * @param {string} id
 * @returns {Promise<{ status: number, body: { id: string } | { error: string } }>}
 *   404 when the Insight isn't among the designer's own
 */
export async function removeInsight(store, id) {
  if (!(await store.userId())) return UNSIGNED;
  if (!z.uuid().safeParse(id).success) return refuse("That is not an Insight.");
  if (!(await store.removeInsight(id))) return { status: 404, body: { error: "There is no such Insight among yours." } };
  return { status: 200, body: { id } };
}
