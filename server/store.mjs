// Saving, as the endpoints see it: an Artefact with its photo and Anatomy, a Thread opened with
// everything on its canvas, and a turn saved with the marks it makes. It runs as the signed-in
// designer, so row-level security decides what they can see (supabase/migrations).
//
// The store speaks to the database through a transport with four calls:
//   userId()               the signed-in designer's id, or null when the request isn't signed in
//   rpc(name, args)        call a function from the migrations; throws on a database error
//   putPhoto(path, bytes)  add a JPEG to the photos bucket
//   getPhoto(path)         read it back as a Buffer; throws, with notFound: true if nothing is there
// server/supabase.mjs is the transport behind Supabase's API; server/testing/test-db.mjs runs the same
// migrations in PGlite for tests.
//
// An Artefact's photo sits at <owner>/<artefact id>.jpg, and its thumbnail beside it at
// <owner>/<artefact id>.thumb.jpg.

import { randomUUID } from "node:crypto";

const photoPath = (owner, artefactId) => `${owner}/${artefactId}.jpg`;
const thumbnailPath = (owner, artefactId) => `${owner}/${artefactId}.thumb.jpg`;

/**
 * @typedef {{ artefactId: string, threadId: string, threadN: number, anatomy: object,
 *   photo: { data: Buffer, b64: string, mediaType: "image/jpeg", width: number, height: number },
 *   turns: Array<{ n: number, author: "user" | "fcrit", text: string, references: string[], saidAt: string | null }>,
 *   marks: Array<{ id: string, cx: number, cy: number, r: number, author: "user" | "fcrit", thread: number, turn: number }>,
 *   insights: Array<{ id: string, thread: number, turn: number, start: number, end: number, phrase: string,
 *     author: "user" | "fcrit", keptAt: string, marks: string[] }>,
 *   claims: Array<import("./disagreements.mjs").Claim>, threads: Array<StoredThread> }} OpenThread
 *   A Thread with what the engine needs: marks holds every mark on the Artefact, with the numbers
 *   of the Thread and turn that made it. A turn's references are its Mark References: the ids of
 *   the marks it points at but did not make, and saidAt is when it was said (null until the
 *   Timeline migration is applied). insights holds every Insight on the Artefact, oldest
 *   kept first: its span in its turn's text (in characters, as [...text] counts them), its words,
 *   who wrote them, when it was kept, and the ids of all its turn's marks, made or referenced.
 *   anatomy is fCrit's own, as first read; claims is what the designer has said about it, in any
 *   Thread, oldest first.
 *   threads holds every Thread on the Artefact in order, this one included.
 */

/**
 * @typedef {{ threadId: string, n: number, startedAt: string | null, bubble: { x: number, y: number } | null,
 *   turns: OpenThread["turns"] }} StoredThread
 *   bubble: where its bubble was dragged to, in pixels of the photo from its top-left corner, or
 *   null if it never was
 */

const storedTurn = ({ n, author, text, references, said_at }) => ({ n, author, text, references, saidAt: said_at ?? null });

/** @returns {StoredThread} */
const storedThread = (t) => ({
  threadId: t.id,
  n: t.n,
  startedAt: t.started_at,
  bubble: t.bubble_x === null ? null : { x: t.bubble_x, y: t.bubble_y },
  turns: t.turns.map(storedTurn),
});

/**
 * The store for one request, acting as whoever the transport is signed in as.
 * @param {{ userId: () => Promise<string | null>, rpc: (name: string, args: object) => Promise<any>,
 *   putPhoto: (path: string, bytes: Buffer) => Promise<void>, getPhoto: (path: string) => Promise<Buffer> }} transport
 */
export function createStore(transport) {
  return {
    /** @returns {Promise<string | null>} the signed-in designer, or null for an unsigned request */
    userId: () => transport.userId(),

    /**
     * Save a new Artefact: its normalised photo and the photo's thumbnail, its Anatomy and its
     * first Thread.
     * @param {{ photo: { data: Buffer, width: number, height: number }, thumbnail: Buffer, anatomy: object }} artefact
     * @returns {Promise<string>} the first Thread's id
     */
    async createArtefact({ photo, thumbnail, anatomy }) {
      const owner = await transport.userId();
      const id = randomUUID();
      const path = photoPath(owner, id);
      await transport.putPhoto(path, photo.data);
      await transport.putPhoto(thumbnailPath(owner, id), thumbnail);
      const created = await transport.rpc("create_artefact", {
        p_id: id,
        p_photo_path: path,
        p_width: photo.width,
        p_height: photo.height,
        p_anatomy: anatomy,
      });
      return created.thread_id;
    },

    /** @returns {Promise<string | null>} the Thread last used on the designer's most recently used Artefact */
    latestThreadId: () => transport.rpc("latest_thread", {}),

    /**
     * The designer's Artefacts, most recently used first: last used at the latest turn, or at the
     * upload if there is none. threadId is the Thread on it last talked in or started. name is the
     * one it was given, or null; kind is what its Anatomy says it is. Both are null until the
     * Artefact names migration is applied.
     * @returns {Promise<Array<{ artefactId: string, threadId: string, lastUsed: Date, name: string | null, kind: string | null }>>}
     */
    async listArtefacts() {
      const list = await transport.rpc("list_artefacts", {});
      return list.map((a) => ({
        artefactId: a.artefact_id, threadId: a.thread_id, lastUsed: new Date(a.last_used), name: a.name ?? null, kind: a.kind ?? null,
      }));
    },

    /**
     * Name an Artefact.
     * @param {string} artefactId
     * @param {string} name  trimmed, not empty
     * @returns {Promise<boolean>} false if there is no such Artefact for this designer
     */
    renameArtefact: (artefactId, name) => transport.rpc("rename_artefact", { p_artefact_id: artefactId, p_name: name }),

    /**
     * An Artefact's thumbnail, as saved beside its photo.
     * @param {string} artefactId  one of the designer's own
     * @returns {Promise<Buffer | null>} JPEG bytes, or null if there is none, as for an Artefact
     *   uploaded before thumbnails were made. Any other error reading it is thrown.
     */
    async thumbnail(artefactId) {
      try {
        return await transport.getPhoto(thumbnailPath(await transport.userId(), artefactId));
      } catch (err) {
        if (err.notFound) return null;
        throw err;
      }
    },

    /**
     * Save an Artefact's thumbnail beside its photo.
     * @param {string} artefactId  one of the designer's own
     * @param {Buffer} bytes  JPEG
     */
    async saveThumbnail(artefactId, bytes) {
      await transport.putPhoto(thumbnailPath(await transport.userId(), artefactId), bytes);
    },

    /**
     * An Artefact's normalised photo.
     * @param {string} artefactId  one of the designer's own
     * @returns {Promise<Buffer>} JPEG bytes
     */
    async photo(artefactId) {
      return transport.getPhoto(photoPath(await transport.userId(), artefactId));
    },

    /** @returns {Promise<OpenThread | null>} null if there is no such Thread for this designer */
    async openThread(threadId) {
      const t = await transport.rpc("open_thread", { p_thread_id: threadId });
      if (!t) return null;
      const data = await transport.getPhoto(t.image.path);
      return {
        artefactId: t.artefact_id,
        threadId: t.thread_id,
        threadN: t.thread_n,
        anatomy: t.anatomy,
        photo: { data, b64: data.toString("base64"), mediaType: "image/jpeg", width: t.image.width, height: t.image.height },
        turns: t.turns.map(storedTurn),
        marks: t.marks.map((m) => ({ id: m.id, cx: m.cx, cy: m.cy, r: m.r, author: m.author, thread: m.thread_n, turn: m.turn_n })),
        // Absent until the Insights migration is applied.
        insights: (t.insights ?? []).map((i) => ({
          id: i.id, thread: i.thread_n, turn: i.turn_n, start: i.start, end: i.end, phrase: i.phrase,
          author: i.author, keptAt: i.kept_at, marks: i.marks,
        })),
        // Absent until the Anatomy disagreements migration is applied.
        claims: t.claims ?? [],
        // Until the Threads migration is applied, only the Thread being opened.
        threads: (t.threads ?? [{ id: t.thread_id, n: t.thread_n, started_at: null, bubble_x: null, bubble_y: null, turns: t.turns }]).map(storedThread),
      };
    },

    /**
     * Start a Thread on an Artefact, or give back the one on it that has no turns yet.
     * @param {string} artefactId
     * @returns {Promise<StoredThread | null>} null if there is no such Artefact for this designer
     */
    async startThread(artefactId) {
      const started = await transport.rpc("start_thread", { p_artefact_id: artefactId });
      return started && storedThread(started);
    },

    /**
     * Keep where a Thread's bubble was dragged to.
     * @param {{ threadId: string, x: number, y: number }} place  in pixels of the photo from its top-left corner
     * @returns {Promise<boolean>} false if there is no such Thread for this designer
     */
    moveBubble: ({ threadId, x, y }) => transport.rpc("move_bubble", { p_thread_id: threadId, p_x: x, p_y: y }),

    /**
     * @param {Date} since
     * @returns {Promise<number>} how many fCrit turns the designer has had since this instant
     */
    fcritTurnsSince: (since) => transport.rpc("fcrit_turns_since", { p_since: since.toISOString() }),

    /**
     * Save one turn and the marks it makes, together or not at all. The database refuses a text
     * whose {<mark id>} isn't a mark on the Artefact.
     * @param {string} threadId
     * @param {{ author: "user" | "fcrit", text: string, marks?: Array<{ id: string, cx: number, cy: number, r: number }> }} turn
     * @returns {Promise<number>} the turn's number in its Thread
     */
    async saveTurn(threadId, { author, text, marks = [] }) {
      const saved = await transport.rpc("save_turn", {
        p_thread_id: threadId,
        p_author: author,
        p_text: text,
        p_marks: marks.map(({ id, cx, cy, r }) => ({ id, cx, cy, r })),
      });
      return saved.n;
    },

    /**
     * Save fCrit's turn, with what the user's message said about the Anatomy, together or not at all.
     * @param {string} threadId
     * @param {{ text: string, marks: Array<{ id: string, cx: number, cy: number, r: number }>,
     *   claims: Array<import("./disagreements.mjs").Claim>, userTurn: number }} turn
     *   userTurn: the number of the user's turn that made the claims
     * @returns {Promise<number>} fCrit's turn's number in its Thread
     */
    async saveFcritTurn(threadId, { text, marks, claims, userTurn }) {
      if (!claims.length) return this.saveTurn(threadId, { author: "fcrit", text, marks });
      const saved = await transport.rpc("save_fcrit_turn", {
        p_thread_id: threadId,
        p_text: text,
        p_marks: marks.map(({ id, cx, cy, r }) => ({ id, cx, cy, r })),
        p_user_turn: userTurn,
        p_claims: claims,
      });
      return saved.n;
    },

    /**
     * Keep a span of a turn as an Insight; the database stamps when.
     * @param {{ id: string, threadId: string, turn: number, start: number, end: number }} insight
     * @returns {Promise<{ id: string } | { refused: string } | null>} null if there is no such turn for this designer
     */
    keepInsight: ({ id, threadId, turn, start, end }) =>
      transport.rpc("keep_insight", { p_id: id, p_thread_id: threadId, p_turn_n: turn, p_start: start, p_end: end }),

    /** @returns {Promise<boolean>} false if there is no such Insight for this designer */
    removeInsight: (id) => transport.rpc("remove_insight", { p_id: id }),
  };
}
