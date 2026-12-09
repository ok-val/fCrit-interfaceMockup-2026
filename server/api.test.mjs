// The endpoints (upload, open, turn) with the model faked and saving in a test database
// (server/testing/test-db.mjs): what the page sends, what it gets back, and what is saved.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { markIds } from "../shared/turn-text.mjs";
import { createArtefact, keepInsight, listArtefacts, moveBubble, openLatest, openThread, removeInsight, renameArtefact, startThread, takeTurn } from "./api.mjs";
import { createStore } from "./store.mjs";
import { DAILY_TURN_LIMIT } from "./daily-limit.mjs";
import { createTestDb, invite, testTransport } from "./testing/test-db.mjs";

let db;
before(async () => {
  db = await createTestDb();
});

/** The store as the holder of token sees it (null: not signed in). */
const storeFor = (token) => createStore(testTransport(db, token));

// A stand-in for the model client: records each request and replies with the given JSON (or raw text).
function fakeClient(reply) {
  const requests = [];
  return {
    requests,
    messages: {
      stream(request) {
        requests.push(request);
        return {
          finalMessage: async () => ({
            model: request.model,
            stop_reason: "end_turn",
            content: [{ type: "text", text: typeof reply === "string" ? reply : JSON.stringify(reply) }],
            usage: { input_tokens: 1000, output_tokens: 200 },
          }),
        };
      },
    },
  };
}

const piece = (id, merges_with, level = "reads as") => ({
  id, name: `piece ${id}`, level, box: { x1: 10, y1: 10, x2: 100, y2: 100 }, merges_with, note: "",
});
const anatomy = { artefact: { kind: "chair", level: "plain" }, pieces: [piece("P1", [])] };
const KB = "# Formal Vocabulary\n\n**Line**: a line.";
const png = (width, height) => sharp({ create: { width, height, channels: 4, background: "#a09080" } }).png().toBuffer();

/** A signed-in tester with an uploaded Artefact; returns their store and the upload's Thread. */
async function testerWithArtefact() {
  const store = storeFor(await invite(db));
  const res = await createArtefact(fakeClient(anatomy), store, await png(800, 600));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return { store, thread: res.body.thread };
}

// ---------- upload ----------

test("an uploaded photo comes back as a JPEG capped at 1024 px, saved as a new Artefact with an empty Thread", async () => {
  const store = storeFor(await invite(db));
  const client = fakeClient({
    artefact: { kind: "chair", level: "plain" },
    pieces: [piece("P1", ["P2"]), piece("P2", []), piece("P3", [], "plain")],
  });

  const res = await createArtefact(client, store, await png(3000, 1500));

  assert.equal(res.status, 200);
  const { thread } = res.body;
  assert.equal(thread.photo.width, 1024);
  assert.equal(thread.photo.height, 512);
  assert.equal((await sharp(Buffer.from(thread.photo.b64, "base64")).metadata()).format, "jpeg");
  assert.deepEqual(thread.turns, []);
  assert.deepEqual(thread.marks, []);
  assert.equal(thread.anatomy, undefined, "the Anatomy is never sent to the page");
  assert.equal(client.requests.length, 1);
  assert.equal((await openLatest(store)).body.thread.threadId, thread.threadId);
});

test("the stored Anatomy has continuity made two-way", async () => {
  const store = storeFor(await invite(db));
  const client = fakeClient({ artefact: { kind: "chair", level: "plain" }, pieces: [piece("P1", ["P2"]), piece("P2", []), piece("P3", [])] });
  const { body } = await createArtefact(client, store, await png(400, 300));

  const saved = await store.openThread(body.thread.threadId);

  assert.deepEqual(saved.anatomy.pieces.map((p) => p.merges_with), [["P2"], ["P1"], []]);
});

test("an upload that is not an image is refused before the model is called", async () => {
  const client = fakeClient({});

  const res = await createArtefact(client, storeFor(await invite(db)), Buffer.from("not a photo at all"));

  assert.equal(res.status, 400);
  assert.match(res.body.error, /image/);
  assert.equal(client.requests.length, 0);
});

test("an Anatomy reply that is not an Anatomy comes back as an error saying so, and nothing is saved", async () => {
  const store = storeFor(await invite(db));

  const res = await createArtefact(fakeClient({ artefact: "chair" }), store, await png(300, 200));

  assert.equal(res.status, 502);
  assert.match(res.body.details[0], /not an Anatomy/);
  assert.equal((await openLatest(store)).body.thread, null);
});

// ---------- coming back ----------

// The database stamps when each row was made, so tests that need other times set them here.
const setArtefactMadeAt = (artefactId, at) => db.query("update public.artefacts set created_at = $1 where id = $2", [at, artefactId]);
const setTurnsMadeAt = (threadId, at) => db.query("update public.turns set created_at = $1 where thread_id = $2", [at, threadId]);

test("the Artefact list holds the tester's own Artefacts, most recently used first", async () => {
  const store = storeFor(await invite(db));
  const upload = async (at) => {
    const { body } = await createArtefact(fakeClient(anatomy), store, await png(400, 300));
    await setArtefactMadeAt(body.thread.artefactId, at);
    return body.thread;
  };
  const old = await upload("2026-09-01T10:00:00Z");
  const middle = await upload("2026-10-01T10:00:00Z");
  const newest = await upload("2026-11-01T10:00:00Z");
  await takeTurn(fakeClient({ text: "Where else?", new_marks: [] }), store, firstMessage(old), { knowledge: KB });
  await setTurnsMadeAt(old.threadId, "2026-12-05T10:00:00Z");
  await testerWithArtefact(); // someone else's

  const res = await listArtefacts(store);

  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.artefacts.map((a) => [a.artefactId, a.threadId, a.lastUsed]),
    [
      [old.artefactId, old.threadId, "2026-12-05T10:00:00.000Z"],
      [newest.artefactId, newest.threadId, "2026-11-01T10:00:00.000Z"],
      [middle.artefactId, middle.threadId, "2026-10-01T10:00:00.000Z"],
    ],
  );
});

test("a tester with no Artefacts gets an empty list", async () => {
  const res = await listArtefacts(storeFor(await invite(db)));

  assert.equal(res.status, 200);
  assert.deepEqual(res.body.artefacts, []);
});

// ---------- the Artefact list's tiles ----------

/** A thumbnail from the list (a JPEG data URL, ready for an img's src), as the image it decodes to. */
const decode = async (thumbnail) => {
  const prefix = "data:image/jpeg;base64,";
  assert.ok(thumbnail.startsWith(prefix), thumbnail.slice(0, 40));
  return sharp(Buffer.from(thumbnail.slice(prefix.length), "base64")).metadata();
};

test("each Artefact in the list comes with a JPEG thumbnail 160 px on its long edge, at the photo's own proportions", async () => {
  const store = storeFor(await invite(db));
  await createArtefact(fakeClient(anatomy), store, await png(600, 900)); // tall
  await createArtefact(fakeClient(anatomy), store, await png(1000, 500)); // wide

  const [wide, tall] = await Promise.all((await listArtefacts(store)).body.artefacts.map((a) => decode(a.thumbnail)));

  assert.deepEqual([tall.format, tall.width, tall.height], ["jpeg", 107, 160]);
  assert.deepEqual([wide.format, wide.width, wide.height], ["jpeg", 160, 80]);
});

test("an Artefact uploaded before thumbnails were made gets one on the first list load, saved so the next load doesn't make it again", async () => {
  const tester = await invite(db);
  const saves = [];
  const transport = testTransport(db, tester);
  const store = createStore({ ...transport, putPhoto: (path, bytes) => (saves.push(path), transport.putPhoto(path, bytes)) });
  const { body } = await createArtefact(fakeClient(anatomy), store, await png(900, 600));
  await db.query("delete from storage.objects where name like '%.thumb.jpg' and owner = $1", [tester]); // as before this ticket
  saves.length = 0;

  const first = (await listArtefacts(store)).body.artefacts[0];
  const second = (await listArtefacts(store)).body.artefacts[0];

  assert.equal(first.artefactId, body.thread.artefactId);
  const image = await decode(first.thumbnail);
  assert.deepEqual([image.format, image.width, image.height], ["jpeg", 160, 107]);
  assert.equal(second.thumbnail, first.thumbnail);
  assert.equal(saves.length, 1, "made and saved once");
});

test("a thumbnail that can't be read for another reason than being missing leaves its tile without one, and isn't remade over the saved one", async () => {
  const tester = await invite(db);
  const saves = [];
  const transport = testTransport(db, tester);
  const store = createStore({
    ...transport,
    putPhoto: (path, bytes) => (saves.push(path), transport.putPhoto(path, bytes)),
    getPhoto: (path) => (path.endsWith(".thumb.jpg") ? Promise.reject(new Error("storage is down")) : transport.getPhoto(path)),
  });
  await createArtefact(fakeClient(anatomy), store, await png(900, 600));
  saves.length = 0;

  const { status, body } = await listArtefacts(store);

  assert.equal(status, 200);
  assert.equal(body.artefacts[0].thumbnail, null);
  assert.deepEqual(saves, [], "nothing remade or saved");
});

test("a new Artefact is called Untitled and the kind of thing its Anatomy says it is, each word capitalised", async () => {
  const store = storeFor(await invite(db));
  const kinds = ["chair", "poster", "side table", "t-shirt"];
  for (const kind of kinds) await createArtefact(fakeClient({ ...anatomy, artefact: { kind, level: "plain" } }), store, await png(400, 300));

  const { artefacts } = (await listArtefacts(store)).body;

  assert.deepEqual(artefacts.map((a) => a.name).reverse(), ["Untitled Chair", "Untitled Poster", "Untitled Side Table", "Untitled T-Shirt"]);
  assert.deepEqual(Object.keys(artefacts[0]).sort(), ["artefactId", "lastUsed", "name", "threadId", "thumbnail"], "nothing more of the Anatomy");
});

test("a renamed Artefact keeps its new name, trimmed, in every later list", async () => {
  const { store, thread } = await testerWithArtefact();

  const res = await renameArtefact(store, { artefactId: thread.artefactId, name: "  Grandad's chair " });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body, { artefactId: thread.artefactId, name: "Grandad's chair" });
  assert.equal((await listArtefacts(store)).body.artefacts[0].name, "Grandad's chair");
});

test("a name that is empty after trimming is refused and the old name stays", async () => {
  const { store, thread } = await testerWithArtefact();
  await renameArtefact(store, { artefactId: thread.artefactId, name: "Bench" });

  const res = await renameArtefact(store, { artefactId: thread.artefactId, name: "   " });

  assert.equal(res.status, 400);
  assert.match(res.body.error, /name/);
  assert.equal((await listArtefacts(store)).body.artefacts[0].name, "Bench");
});

test("a tester cannot rename another tester's Artefact, and a request that isn't one is refused", async () => {
  const ann = await testerWithArtefact();
  const ben = storeFor(await invite(db));

  assert.equal((await renameArtefact(ben, { artefactId: ann.thread.artefactId, name: "Mine" })).status, 404);
  assert.equal((await renameArtefact(ann.store, { artefactId: "not-an-artefact", name: "Mine" })).status, 400);
  assert.equal((await renameArtefact(storeFor(null), { artefactId: ann.thread.artefactId, name: "Mine" })).status, 401);
  assert.equal((await listArtefacts(ann.store)).body.artefacts[0].name, "Untitled Chair");
});

test("opening an older Artefact shows its circles and its Thread, and a new message continues it", async () => {
  const { store, thread: older } = await testerWithArtefact();
  const first = firstMessage(older);
  await takeTurn(fakeClient({ text: "Does it carry into {N1}?", new_marks: [{ id: "N1", box: [10, 10, 50, 50] }] }), store, first, { knowledge: KB });
  await setTurnsMadeAt(older.threadId, "2026-09-01T10:00:00Z");
  await setArtefactMadeAt(older.artefactId, "2026-09-01T09:00:00Z");
  await createArtefact(fakeClient(anatomy), store, await png(500, 500)); // newer, so it opens on sign-in

  const opened = await openThread(store, older.threadId);

  assert.equal(opened.status, 200);
  const { thread } = opened.body;
  assert.equal(thread.photo.b64, older.photo.b64);
  assert.deepEqual(thread.turns.map((t) => t.author), ["user", "fcrit"]);
  assert.deepEqual(thread.marks.map((m) => m.author), ["user", "fcrit"]);
  assert.equal(thread.anatomy, undefined, "the Anatomy is never sent to the page");

  const client = fakeClient({ text: "And here?", new_marks: [] });
  const res = await takeTurn(client, store, { threadId: older.threadId, message: `Back to {${first.marks[0].id}}.`, marks: [] }, { knowledge: KB });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.turn.n, 4);
  const sent = client.requests[0].messages[0].content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
  assert.match(sent, /\(turn 1\) The user: I like this \{M1\}\./);
  assert.match(sent, /\(turn 2\) fCrit: Does it carry into \{M2\}\?/);
  assert.equal((await listArtefacts(store)).body.artefacts[0].artefactId, older.artefactId, "it is now the most recently used");
});

test("sign-in opens the most recently used Artefact, not the newest upload", async () => {
  const { store, thread: older } = await testerWithArtefact();
  await takeTurn(fakeClient({ text: "Where else?", new_marks: [] }), store, firstMessage(older), { knowledge: KB });
  await setArtefactMadeAt(older.artefactId, "2026-11-01T10:00:00Z");
  await setTurnsMadeAt(older.threadId, "2026-12-01T10:00:00Z");
  const { body } = await createArtefact(fakeClient(anatomy), store, await png(500, 500));
  await setArtefactMadeAt(body.thread.artefactId, "2026-11-15T10:00:00Z");

  const res = await openLatest(store);

  assert.equal(res.body.thread.threadId, older.threadId);
});

test("a tester cannot open another tester's Thread, and a Thread id that isn't one is refused", async () => {
  const ann = await testerWithArtefact();
  const ben = storeFor(await invite(db));

  assert.equal((await openThread(ben, ann.thread.threadId)).status, 404);
  assert.equal((await openThread(ann.store, "not-a-thread")).status, 400);
  assert.equal((await openThread(storeFor(null), ann.thread.threadId)).status, 401);
});

// ---------- signing in ----------

test("an unsigned request is refused, with no model call and nothing saved", async () => {
  const client = fakeClient(anatomy);
  const { thread } = await testerWithArtefact();
  const unsigned = storeFor(null);
  const turn = { threadId: thread.threadId, message: "Hello.", marks: [] };

  for (const res of [
    await createArtefact(client, unsigned, await png(300, 200)),
    await openLatest(unsigned),
    await takeTurn(client, unsigned, turn, { knowledge: KB }),
  ]) {
    assert.equal(res.status, 401);
    assert.match(res.body.error, /[Ss]ign in/);
  }
  assert.equal(client.requests.length, 0);
});

// ---------- a turn ----------

/** The user's message with one new circle in it. */
function firstMessage(thread, text = (id) => `I like this {${id}}.`) {
  const id = randomUUID();
  return { threadId: thread.threadId, message: text(id), marks: [{ id, cx: 200, cy: 200, r: 60 }] };
}

test("fCrit's new-mark boxes are saved as its circles, a little larger than the box, inline where it put them", async () => {
  const { store, thread } = await testerWithArtefact();
  const request = firstMessage(thread);
  const client = fakeClient({
    text: "What about this {M1} do you like, and does it carry into {N1}?",
    new_marks: [{ id: "N1", box: [400, 300, 500, 400] }],
  });

  const res = await takeTurn(client, store, request, { knowledge: KB });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  const { turn } = res.body;
  assert.equal(turn.author, "fcrit");
  assert.equal(turn.n, 2);
  const [made] = turn.marks;
  assert.deepEqual([made.cx, made.cy, made.author, made.turn], [450, 350, "fcrit", 2]);
  assert.ok(made.r > 50 && made.r < 65, `radius ${made.r} should be a little over half the box`);
  assert.equal(turn.text, `What about this {${request.marks[0].id}} do you like, and does it carry into {${made.id}}?`);

  const saved = (await openLatest(store)).body.thread;
  const savedCircle = saved.marks.find((m) => m.id === made.id);
  assert.deepEqual([savedCircle.cx, savedCircle.cy, savedCircle.author, savedCircle.turn], [450, 350, "fcrit", 2]);
  assert.ok(Math.abs(savedCircle.r - made.r) < 0.01);
});

test("reloading keeps the Artefact, its Thread, its turns and its circles, and every saved tag resolves to a saved mark", async () => {
  const { store, thread } = await testerWithArtefact();
  const first = firstMessage(thread);
  await takeTurn(fakeClient({ text: "Does it carry into {N1}?", new_marks: [{ id: "N1", box: [10, 10, 50, 50] }] }), store, first, { knowledge: KB });
  const second = firstMessage(thread, (id) => `Yes, and here {${id}}, like {${first.marks[0].id}}.`);
  await takeTurn(fakeClient({ text: "Set this {M3} beside {M1}.", new_marks: [] }), store, second, { knowledge: KB });

  const reloaded = (await openLatest(store)).body.thread;

  assert.equal(reloaded.threadId, thread.threadId);
  assert.equal(reloaded.photo.b64, thread.photo.b64);
  assert.deepEqual(reloaded.turns.map((t) => [t.n, t.author]), [[1, "user"], [2, "fcrit"], [3, "user"], [4, "fcrit"]]);
  assert.deepEqual(reloaded.marks.map((m) => [m.author, m.turn]), [["user", 1], ["fcrit", 2], ["user", 3]]);
  const saved = new Set(reloaded.marks.map((m) => m.id));
  for (const t of reloaded.turns) for (const id of markIds(t.text)) assert.ok(saved.has(id), `turn ${t.n}: {${id}} is not a saved mark`);
  assert.equal(reloaded.turns[3].text, `Set this {${second.marks[0].id}} beside {${first.marks[0].id}}.`);
});

test("fCrit sees the Thread so far and every circle on the Artefact on its next turn", async () => {
  const { store, thread } = await testerWithArtefact();
  await takeTurn(fakeClient({ text: "Where else?", new_marks: [] }), store, firstMessage(thread), { knowledge: KB });
  const client = fakeClient({ text: "And here?", new_marks: [] });

  await takeTurn(client, store, firstMessage(thread, (id) => `Here {${id}}.`), { knowledge: KB });

  const sent = client.requests[0].messages[0].content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
  assert.match(sent, /\(turn 1\) The user: I like this \{M1\}\./);
  assert.match(sent, /\(turn 2\) fCrit: Where else\?/);
  assert.match(sent, /M2: made by the user in Thread 1, turn 3/);
});

test("a malformed model reply saves nothing for fCrit's turn and returns a visible error; the user's turn is kept", async () => {
  const { store, thread } = await testerWithArtefact();
  const request = firstMessage(thread);

  for (const reply of ['{"text": "Look at this", ', { text: "Look at {M7}.", new_marks: [] }]) {
    const res = await takeTurn(fakeClient(reply), store, { threadId: thread.threadId, message: "Again.", marks: [] }, { knowledge: KB });
    assert.equal(res.status, 502);
    assert.equal(res.body.turn, undefined);
    assert.match(res.body.error, /fCrit's reply/);
    assert.ok(res.body.details.length > 0);
  }
  const res = await takeTurn(fakeClient({ text: "Look at {M7}.", new_marks: [] }), store, request, { knowledge: KB });
  assert.ok(res.body.details.some((d) => d.includes("{M7} resolves to no mark")), res.body.details.join("; "));
  assert.equal(res.body.userTurn.text, request.message);

  const saved = (await openLatest(store)).body.thread;
  assert.deepEqual(saved.turns.map((t) => t.author), ["user", "user", "user"]);
  assert.deepEqual(saved.marks.map((m) => m.author), ["user"]);
});

test("a message pointing at a mark that is neither on the Artefact nor sent with it is refused before anything is saved", async () => {
  const { store, thread } = await testerWithArtefact();
  const client = fakeClient({ text: "Fine.", new_marks: [] });

  for (const request of [
    { threadId: thread.threadId, message: `This {${randomUUID()}}.`, marks: [] },
    { ...firstMessage(thread), message: "A circle sent but not placed." },
    { message: "hello" },
  ]) {
    const res = await takeTurn(client, store, request, { knowledge: KB });
    assert.equal(res.status, 400);
  }
  assert.equal(client.requests.length, 0);
  assert.deepEqual((await openLatest(store)).body.thread.turns, []);
});

test("a tester cannot take a turn in, or open, another tester's Thread", async () => {
  const ann = await testerWithArtefact();
  const ben = storeFor(await invite(db));
  const client = fakeClient({ text: "Fine.", new_marks: [] });

  const res = await takeTurn(client, ben, firstMessage(ann.thread), { knowledge: KB });

  assert.equal(res.status, 404);
  assert.equal(client.requests.length, 0);
  assert.equal((await openLatest(ben)).body.thread, null);
  assert.deepEqual((await openLatest(ann.store)).body.thread.turns, []);
});

test("when fCrit can't be reached after the user's turn is saved, the error still says the user's turn was kept", async () => {
  const { store, thread } = await testerWithArtefact();
  const request = firstMessage(thread);
  const unreachable = { messages: { stream: () => ({ finalMessage: async () => { throw new Error("connection reset"); } }) } };

  const res = await takeTurn(unreachable, store, request, { knowledge: KB });

  assert.equal(res.status, 500);
  assert.match(res.body.error, /connection reset/);
  assert.equal(res.body.userTurn.text, request.message);
  assert.deepEqual(res.body.userTurn.marks.map((m) => m.id), [request.marks[0].id]);
  assert.deepEqual((await openLatest(store)).body.thread.turns.map((t) => t.author), ["user"]);
});

// ---------- Mark References ----------

const referencesOf = (thread) => thread.turns.map((t) => t.references);

test("an existing circle in a message is saved as a Mark Reference, not a new mark", async () => {
  const { store, thread } = await testerWithArtefact();
  const first = firstMessage(thread);
  const circle = first.marks[0].id;
  const quiet = () => fakeClient({ text: "Go on.", new_marks: [] });
  await takeTurn(quiet(), store, first, { knowledge: KB });

  const second = firstMessage(thread, (id) => `This {${id}} is like that {${circle}}, yes, that {${circle}}.`);
  const res = await takeTurn(quiet(), store, second, { knowledge: KB });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  const saved = (await openThread(store, thread.threadId)).body.thread;
  assert.deepEqual(referencesOf(saved), [[], [], [circle], []]);
  assert.deepEqual(saved.marks.map((m) => m.id), [circle, second.marks[0].id]);
});

test("fCrit's mention of an existing tag is saved as a Mark Reference, and its new circle is not", async () => {
  const { store, thread } = await testerWithArtefact();
  const first = firstMessage(thread);
  const client = fakeClient({ text: "Does this {M1} carry into {N1}?", new_marks: [{ id: "N1", box: [10, 10, 50, 50] }] });

  await takeTurn(client, store, first, { knowledge: KB });

  const saved = (await openThread(store, thread.threadId)).body.thread;
  assert.deepEqual(referencesOf(saved), [[], [first.marks[0].id]]);
});

test("a circle from another Thread can be referenced, by the user and by fCrit", async () => {
  const { store, thread } = await testerWithArtefact();
  const first = firstMessage(thread);
  const circle = first.marks[0].id;
  await takeTurn(fakeClient({ text: "Go on.", new_marks: [] }), store, first, { knowledge: KB });
  const other = (await start(store, thread.artefactId)).threadId;

  const res = await takeTurn(fakeClient({ text: "What about {M1}?", new_marks: [] }), store, { threadId: other, message: `Back to {${circle}}.`, marks: [] }, { knowledge: KB });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  const saved = (await openThread(store, other)).body.thread;
  assert.deepEqual(referencesOf(saved), [[circle], [circle]]);
  assert.deepEqual(saved.marks.map((m) => [m.id, m.author, m.thread, m.turn]), [[circle, "user", 1, 1]]);
});

test("a mark keeps its author and making turn when either author references it, and can't be sent as a new one", async () => {
  const { store, thread } = await testerWithArtefact();
  const first = firstMessage(thread);
  await takeTurn(fakeClient({ text: "And {N1}?", new_marks: [{ id: "N1", box: [10, 10, 50, 50] }] }), store, first, { knowledge: KB });
  const before = (await openThread(store, thread.threadId)).body.thread.marks;
  assert.deepEqual(before.map((m) => [m.author, m.turn]), [["user", 1], ["fcrit", 2]]);

  const message = `Both {${before[0].id}} {${before[1].id}}.`;
  const resent = await takeTurn(fakeClient({}), store, { threadId: thread.threadId, message, marks: [{ id: before[1].id, cx: 1, cy: 1, r: 1 }] }, { knowledge: KB });
  await takeTurn(fakeClient({ text: "{M1} beside {M2}.", new_marks: [] }), store, { threadId: thread.threadId, message, marks: [] }, { knowledge: KB });

  assert.equal(resent.status, 400);
  const saved = (await openThread(store, thread.threadId)).body.thread;
  assert.deepEqual(saved.marks, before);
  assert.deepEqual(referencesOf(saved).slice(2), [[before[0].id, before[1].id], [before[0].id, before[1].id]]);
});

// ---------- Insights ----------

/** Where `phrase` sits in a turn of an opened Thread, as the request the page sends to keep it. */
function highlight(thread, n, phrase) {
  const { text } = thread.turns.find((t) => t.n === n);
  const start = [...text.slice(0, text.indexOf(phrase))].length;
  return { id: randomUUID(), threadId: thread.threadId, turn: n, start, end: start + [...phrase].length };
}

/** A tester whose Thread has one exchange: their circle in turn 1; that circle and one of fCrit's in turn 2. */
async function testerWithExchange(text) {
  const { store, thread } = await testerWithArtefact();
  const reply = { text: "Does the sweep of {M1} carry into {N1}?", new_marks: [{ id: "N1", box: [10, 10, 50, 50] }] };
  await takeTurn(fakeClient(reply), store, firstMessage(thread, text), { knowledge: KB });
  return { store, thread: (await openThread(store, thread.threadId)).body.thread };
}

const insightsOf = async (store, threadId) => (await openThread(store, threadId)).body.thread.insights;

/** Keep a phrase that should be kept. */
async function keep(store, request) {
  const res = await keepInsight(store, request);
  assert.equal(res.status, 200, JSON.stringify(res.body));
}

test("a phrase highlighted in either author's turn is kept with who wrote it, and survives a reload", async () => {
  const { store, thread } = await testerWithExchange((id) => `🪑 It looks noodle-y {${id}} to me.`);
  const own = highlight(thread, 1, "noodle-y");
  const fcrits = highlight(thread, 2, "the sweep");

  await keep(store, own);
  await keep(store, fcrits);

  assert.deepEqual(
    (await insightsOf(store, thread.threadId)).map((i) => [i.id, i.turn, i.start, i.end, i.phrase, i.author]),
    [
      [own.id, 1, 11, 19, "noodle-y", "user"],
      [fcrits.id, 2, 5, 14, "the sweep", "fcrit"],
    ],
  );
});

test("an Insight records when it was kept, apart from when its words were said", async () => {
  const { store, thread } = await testerWithExchange();
  await setTurnsMadeAt(thread.threadId, "2026-09-01T10:00:00Z");
  const before = Date.now();

  await keep(store, highlight(thread, 1, "I like"));

  const [insight] = await insightsOf(store, thread.threadId);
  assert.ok(Math.abs(new Date(insight.keptAt) - before) < 60_000, insight.keptAt);
});

test("a newer wording sits beside an older one, oldest kept first", async () => {
  const { store, thread } = await testerWithExchange((id) => `Noodle-y {${id}}, or a held breath.`);

  await keep(store, highlight(thread, 1, "a held breath"));
  await keep(store, highlight(thread, 1, "Noodle-y"));

  assert.deepEqual((await insightsOf(store, thread.threadId)).map((i) => i.phrase), ["a held breath", "Noodle-y"]);
});

test("fCrit sees each mark's Insights: those of every turn that made or references it, in any Thread", async () => {
  const { store, thread } = await testerWithExchange((id) => `It looks noodle-y {${id}} to me.`);
  await keep(store, highlight(thread, 1, `noodle-y {${thread.marks[0].id}} to me`));
  await keep(store, highlight(thread, 2, "the sweep"));
  const other = (await start(store, thread.artefactId)).threadId;
  const client = fakeClient({ text: "Go on.", new_marks: [] });

  await takeTurn(client, store, { ...firstMessage(thread, (id) => `And here {${id}}.`), threadId: other }, { knowledge: KB });

  const sent = client.requests[0].messages[0].content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
  assert.match(sent, /M1: made by the user in Thread 1, turn 1\. Insights: "noodle-y to me", "the sweep"\./);
  assert.match(sent, /M2: made by fCrit in Thread 1, turn 2\. Insights: "the sweep"\./);
  assert.match(sent, /M3: made by the user in Thread 2, turn 1\. No insights\./);
  assert.deepEqual(await insightsOf(store, other), [], "the other Thread's page shows only its own");
});

test("a span that isn't words in a turn, or overlaps a kept phrase, is refused and nothing more is kept", async () => {
  const { store, thread } = await testerWithExchange((id) => `It looks noodle-y {${id}} to me.`);
  const kept = highlight(thread, 1, "looks noodle-y");
  await keep(store, kept);

  for (const request of [
    highlight(thread, 1, "noodle-y"),
    highlight(thread, 1, "It looks"),
    highlight(thread, 1, `{${thread.marks[0].id}}`),
    highlight(thread, 1, thread.marks[0].id),
    { ...highlight(thread, 1, "me."), end: 500 },
    { ...highlight(thread, 1, "to me"), end: 0 },
    { ...highlight(thread, 1, "to me"), id: "not-an-id" },
    { threadId: thread.threadId },
  ]) {
    const res = await keepInsight(store, request);
    assert.equal(res.status, 400, JSON.stringify([request, res.body]));
  }
  assert.equal((await keepInsight(store, { ...kept, id: randomUUID(), turn: 9 })).status, 404);
  assert.deepEqual((await insightsOf(store, thread.threadId)).map((i) => i.id), [kept.id]);
});

test("an Insight kept by mistake can be removed, and is then gone", async () => {
  const { store, thread } = await testerWithExchange((id) => `It looks noodle-y {${id}} to me.`);
  const wrong = highlight(thread, 1, "It looks");
  const right = highlight(thread, 1, "noodle-y");
  await keep(store, wrong);
  await keep(store, right);

  assert.equal((await removeInsight(store, wrong.id)).status, 200);

  assert.deepEqual((await insightsOf(store, thread.threadId)).map((i) => i.id), [right.id]);
  assert.equal((await removeInsight(store, wrong.id)).status, 404);
  assert.equal((await removeInsight(store, "not-an-id")).status, 400);
});

test("a tester cannot keep a phrase in another tester's Thread or remove their Insight, and an unsigned request is refused", async () => {
  const ann = await testerWithExchange();
  const kept = highlight(ann.thread, 1, "I like");
  await keep(ann.store, kept);
  const again = highlight(ann.thread, 2, "the sweep");

  for (const [store, status] of [[storeFor(await invite(db)), 404], [storeFor(null), 401]]) {
    assert.equal((await keepInsight(store, again)).status, status);
    assert.equal((await removeInsight(store, kept.id)).status, status);
  }
  assert.deepEqual((await insightsOf(ann.store, ann.thread.threadId)).map((i) => i.id), [kept.id]);
});

// ---------- several Threads on one Artefact ----------

/** Start a Thread on the tester's Artefact, and give it as the page gets it. */
async function start(store, artefactId) {
  const res = await startThread(store, { artefactId });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.thread;
}

test("a second Thread starts empty on the same Artefact, and opening either shows both with their own turns and Insights", async () => {
  const { store, thread: first } = await testerWithExchange((id) => `It looks noodle-y {${id}} to me.`);
  await keep(store, highlight(first, 1, "noodle-y"));
  const before = Date.now();

  const second = await start(store, first.artefactId);

  assert.equal(second.n, 2);
  assert.deepEqual([second.turns, second.insights, second.bubble], [[], [], null]);
  assert.ok(Math.abs(new Date(second.startedAt) - before) < 60_000, second.startedAt);

  const circle = first.marks[0].id;
  const client = fakeClient({ text: "Go on.", new_marks: [] });
  await takeTurn(client, store, { threadId: second.threadId, message: `Back to {${circle}}, held breath.`, marks: [] }, { knowledge: KB });
  await keep(store, { id: randomUUID(), threadId: second.threadId, turn: 2, start: 0, end: 2 });

  const shown = (thread) => [thread.threadId, thread.n, thread.turns.length, thread.insights.map((i) => i.phrase)];
  const firstShown = [first.threadId, 1, 2, ["noodle-y"]];
  const secondShown = [second.threadId, 2, 2, ["Go"]];
  for (const [open, own, other] of [[first, firstShown, secondShown], [second, secondShown, firstShown]]) {
    const { thread } = (await openThread(store, open.threadId)).body;
    assert.deepEqual(shown(thread), own);
    assert.deepEqual(thread.otherThreads.map(shown), [other]);
    assert.deepEqual(thread.marks.length, 2, "every circle on the Artefact shows in both");
  }
  const reopened = (await openThread(store, first.threadId)).body.thread.otherThreads[0];
  assert.deepEqual(referencesOf(reopened), [[circle], []]);
  const sent = client.requests[0].messages[0].content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
  assert.doesNotMatch(sent, /It looks noodle-y/, "fCrit is told this Thread's turns, not another's");
});

test("starting a Thread while one has no turns gives that one back, so empty Threads don't pile up", async () => {
  const { store, thread } = await testerWithExchange();

  const second = await start(store, thread.artefactId);
  const again = await start(store, thread.artefactId);

  assert.equal(again.threadId, second.threadId);
  assert.equal((await openThread(store, thread.threadId)).body.thread.otherThreads.length, 1);
});

test("a tester cannot start a Thread on another tester's Artefact, and a request that isn't one is refused", async () => {
  const ann = await testerWithExchange();
  const request = { artefactId: ann.thread.artefactId };

  assert.equal((await startThread(storeFor(await invite(db)), request)).status, 404);
  assert.equal((await startThread(storeFor(null), request)).status, 401);
  assert.equal((await startThread(ann.store, { artefactId: "not-an-id" })).status, 400);
  assert.deepEqual((await openThread(ann.store, ann.thread.threadId)).body.thread.otherThreads, []);
});

test("a bubble stays where it was last dragged, and an undragged one has no place yet", async () => {
  const { store, thread } = await testerWithExchange();
  const second = await start(store, thread.artefactId);

  await moveBubble(store, { threadId: second.threadId, x: 5, y: 5 });
  const res = await moveBubble(store, { threadId: second.threadId, x: -120.5, y: 840 });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  const reloaded = (await openThread(store, thread.threadId)).body.thread;
  assert.equal(reloaded.bubble, null);
  assert.deepEqual(reloaded.otherThreads.map((t) => t.bubble), [{ x: -120.5, y: 840 }]);
});

test("a tester cannot move another tester's bubble, and a place that isn't one is refused", async () => {
  const ann = await testerWithExchange();
  const request = { threadId: ann.thread.threadId, x: 1, y: 2 };

  assert.equal((await moveBubble(storeFor(await invite(db)), request)).status, 404);
  assert.equal((await moveBubble(storeFor(null), request)).status, 401);
  for (const bad of [{ ...request, threadId: "not-an-id" }, { ...request, x: "left" }, { ...request, y: undefined }, { ...request, x: 1e40 }]) {
    assert.equal((await moveBubble(ann.store, bad)).status, 400);
  }
  assert.equal((await openThread(ann.store, ann.thread.threadId)).body.thread.bubble, null);
});

test("coming back opens the Artefact at the Thread last talked in or started", async () => {
  const { store, thread } = await testerWithExchange();
  const opens = async () => [(await openLatest(store)).body.thread.threadId, (await listArtefacts(store)).body.artefacts[0].threadId];

  const second = await start(store, thread.artefactId);
  assert.deepEqual(await opens(), [second.threadId, second.threadId]);

  await takeTurn(fakeClient({ text: "Go on.", new_marks: [] }), store, firstMessage(thread), { knowledge: KB });
  assert.deepEqual(await opens(), [thread.threadId, thread.threadId]);
});

test("each turn says when it was said, in the opened Thread and the Artefact's others", async () => {
  const { store, thread } = await testerWithExchange();
  const second = await start(store, thread.artefactId);
  await takeTurn(fakeClient({ text: "Go on.", new_marks: [] }), store, firstMessage(second), { knowledge: KB });
  await setTurnsMadeAt(thread.threadId, "2026-09-01T10:00:00Z");
  await setTurnsMadeAt(second.threadId, "2026-12-05T10:00:00Z");

  const opened = (await openThread(store, thread.threadId)).body.thread;

  const saidAt = (t) => t.turns.map((turn) => new Date(turn.saidAt).toISOString());
  assert.deepEqual(saidAt(opened), ["2026-09-01T10:00:00.000Z", "2026-09-01T10:00:00.000Z"]);
  assert.deepEqual(opened.otherThreads.map(saidAt), [["2026-12-05T10:00:00.000Z", "2026-12-05T10:00:00.000Z"]]);
});

// ---------- the daily turn limit ----------

/**
 * A tester whose Thread already holds `count` turns by `author`, all made at `at`. The turns are
 * saved through the store; only their time is set directly, since the database stamps it.
 */
async function testerWithTurnsAt(count, at, author = "fcrit") {
  const { store, thread } = await testerWithArtefact();
  for (let i = 0; i < count; i++) await store.saveTurn(thread.threadId, { author, text: `Turn ${i + 1}.` });
  await db.query("update public.turns set created_at = $1 where thread_id = $2", [at, thread.threadId]);
  return { store, thread };
}

const TODAY = new Date("2026-12-06T14:00:00-05:00"); // 2 pm in New York

test("the 41st turn of the day gets \"Let's pick this up tomorrow\", with no model call and nothing saved", async () => {
  const { store, thread } = await testerWithTurnsAt(DAILY_TURN_LIMIT, new Date("2026-12-06T09:00:00-05:00"));
  const client = fakeClient({ text: "Fine.", new_marks: [] });

  const res = await takeTurn(client, store, firstMessage(thread), { knowledge: KB, now: TODAY });

  assert.equal(DAILY_TURN_LIMIT, 40);
  assert.equal(res.status, 429);
  assert.match(res.body.error, /Let's pick this up tomorrow/);
  assert.equal(res.body.userTurn, undefined);
  assert.equal(client.requests.length, 0);
  assert.equal((await openLatest(store)).body.thread.turns.length, DAILY_TURN_LIMIT);
});

test("the 40th turn of the day is still answered", async () => {
  const { store, thread } = await testerWithTurnsAt(DAILY_TURN_LIMIT - 1, new Date("2026-12-06T09:00:00-05:00"));
  const client = fakeClient({ text: "Fine.", new_marks: [] });

  const res = await takeTurn(client, store, firstMessage(thread), { knowledge: KB, now: TODAY });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(client.requests.length, 1);
});

test("the count starts again at midnight in New York, on ordinary days and on the days the clocks change", async () => {
  const cases = [
    // [when the day's turns were made, just before midnight, just after midnight]
    ["2026-12-06T23:30:00-05:00", "2026-12-06T23:59:59-05:00", "2026-12-07T00:00:00-05:00"],
    ["2026-03-08T00:30:00-05:00", "2026-03-08T23:59:59-04:00", "2026-03-09T00:00:00-04:00"], // clocks go forward that night
    ["2026-11-01T00:30:00-04:00", "2026-11-01T23:59:59-05:00", "2026-11-02T00:00:00-05:00"], // clocks go back that night
  ];
  for (const [madeAt, beforeMidnight, afterMidnight] of cases) {
    const { store, thread } = await testerWithTurnsAt(DAILY_TURN_LIMIT, new Date(madeAt));
    const client = fakeClient({ text: "Fine.", new_marks: [] });

    const late = await takeTurn(client, store, firstMessage(thread), { knowledge: KB, now: new Date(beforeMidnight) });
    const next = await takeTurn(client, store, firstMessage(thread), { knowledge: KB, now: new Date(afterMidnight) });

    assert.equal(late.status, 429, `${beforeMidnight} is still the day of ${madeAt}`);
    assert.equal(next.status, 200, `${afterMidnight} is a new day: ${JSON.stringify(next.body)}`);
    assert.equal(client.requests.length, 1);
  }
});

test("only the tester's own fCrit turns count towards their limit", async () => {
  const morning = new Date("2026-12-06T09:00:00-05:00");
  const other = await testerWithTurnsAt(DAILY_TURN_LIMIT, morning);
  const chatty = await testerWithTurnsAt(DAILY_TURN_LIMIT, morning, "user");
  const answer = () => fakeClient({ text: "Fine.", new_marks: [] });

  const res = await takeTurn(answer(), chatty.store, firstMessage(chatty.thread), { knowledge: KB, now: TODAY });
  const othersRes = await takeTurn(answer(), other.store, firstMessage(other.thread), { knowledge: KB, now: TODAY });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(othersRes.status, 429);
});

// ---------- Anatomy disagreements ----------

const JOINED = {
  artefact: { kind: "chair", level: "plain" },
  pieces: [
    { ...piece("P1", ["P2"], "plain"), name: "backrest" },
    { ...piece("P2", ["P1"], "reads as"), name: "lower panel" },
    { ...piece("P3", [], "plain"), name: "front leg" },
    { ...piece("P4", [], "plain"), name: "arm" },
    { ...piece("P5", [], "open"), name: "pale shape" },
  ],
};
const nothingHeard = { readings: [], joins: [], names: [] };

/** A tester on a chair with plain, reads-as and open pieces; say() sends a message fCrit hears as given. */
async function testerDisagreeing() {
  const store = storeFor(await invite(db));
  const { body } = await createArtefact(fakeClient(JOINED), store, await png(800, 600));
  const { artefactId, threadId } = body.thread;
  const say = async (message, heard = {}, { marks = [], thread = threadId } = {}) => {
    const res = await takeTurn(fakeClient({ text: "Say more.", new_marks: [], heard: { ...nothingHeard, ...heard } }), store, { threadId: thread, message, marks }, { knowledge: KB });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return res;
  };
  /** What fCrit is told about one piece on its next turn, in a new Thread. */
  const told = async (id) => {
    const thread = (await startThread(store, { artefactId })).body.thread.threadId;
    const client = fakeClient({ text: "Go on.", new_marks: [], heard: nothingHeard });
    await takeTurn(client, store, { threadId: thread, message: "Hello again.", marks: [] }, { knowledge: KB });
    const text = client.requests[0].messages.flatMap((m) => m.content).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    return text.split("\n").find((l) => l.startsWith(`- ${id} `));
  };
  return { store, threadId, say, told };
}

const circle = () => ({ id: randomUUID(), cx: 100, cy: 100, r: 30 });

test("a tester's reading of a reads-as or open piece replaces fCrit's in later turns, with the original still stored", async () => {
  for (const id of ["P2", "P5"]) {
    const { store, threadId, say, told } = await testerDisagreeing();

    const res = await say("That's a shadow.", { readings: [{ piece: id, reading: "a shadow" }] });

    assert.match(await told(id), /The user's reading, which replaces yours: "a shadow"\./);
    assert.deepEqual((await store.openThread(threadId)).anatomy, JOINED);
    assert.doesNotMatch(JSON.stringify(res.body), /heard|reading/, "the page is never sent it");
  }
});

test("a tester who changes their mind about a reads-as piece is taken at their newest reading", async () => {
  const { say, told } = await testerDisagreeing();
  await say("A shadow.", { readings: [{ piece: "P2", reading: "a shadow" }] });
  await say("No, a shelf.", { readings: [{ piece: "P2", reading: "a shelf" }] });

  const line = await told("P2");
  assert.match(line, /"a shelf"/);
  assert.doesNotMatch(line, /shadow/);
});

test("a disputed plain piece changes only once the tester has shown where, in a later message", async () => {
  const { say, told } = await testerDisagreeing();
  const heard = { readings: [{ piece: "P3", reading: "a brace" }] };
  const [first, second] = [circle(), circle()];

  await say(`This {${first.id}} is a brace.`, heard, { marks: [first] });
  assert.match(await told("P3"), /Disputed by the user, yet to be shown: it is "a brace"\./);
  assert.doesNotMatch(await told("P3"), /replaces yours/);

  await say("It just is a brace.", heard);
  assert.doesNotMatch(await told("P3"), /replaces yours/, "saying it again shows nothing");

  await say(`Here {${second.id}}.`, heard, { marks: [second] });
  assert.match(await told("P3"), /which replaces yours: "a brace"\./);
  assert.doesNotMatch(await told("P3"), /Disputed/);
});

test("circling something without fCrit accepting it leaves a plain piece as it was", async () => {
  const { say, told } = await testerDisagreeing();
  const c = circle();
  await say("The leg is a brace.", { readings: [{ piece: "P3", reading: "a brace" }] });
  await say(`Here {${c.id}}.`, {}, { marks: [c] });

  assert.doesNotMatch(await told("P3"), /replaces yours/);
});

test("where one of two pieces is less than plain, the tester's reading of the join wins at once, both ways", async () => {
  const { say, told } = await testerDisagreeing();

  await say("The panel is separate.", { joins: [{ pieces: ["P1", "P2"], one: false }] });
  for (const [id, other] of [["P1", "P2"], ["P2", "P1"]]) {
    assert.match(await told(id), new RegExp(`replaces yours: separate from ${other}\\.`));
    assert.doesNotMatch(await told(id), /Continuous with/);
  }

  await say("The leg runs into it.", { joins: [{ pieces: ["P2", "P3"], one: true }] });
  assert.match(await told("P2"), /Continuous with P3\./);
  assert.match(await told("P3"), /Continuous with P2\./);
});

test("a join between two plain pieces is a dispute until shown", async () => {
  const { say, told } = await testerDisagreeing();
  const heard = { joins: [{ pieces: ["P3", "P4"], one: true }] };
  const c = circle();

  await say("The leg and arm are one tube.", heard);
  assert.match(await told("P4"), /Disputed by the user, yet to be shown: it is one with P3\./);
  assert.doesNotMatch(await told("P4"), /Continuous with/);

  await say(`Here {${c.id}}.`, { joins: [{ pieces: ["P4", "P3"], one: true }] }, { marks: [c] });
  assert.match(await told("P3"), /Continuous with P4\./);
  assert.match(await told("P4"), /Continuous with P3\./);
});

test("a tester's own name sits beside the conventional one; another piece's name does not become theirs", async () => {
  const { say, told } = await testerDisagreeing();

  await say("The tail.", { names: [{ piece: "P2", name: "the tail" }] });
  await say("The arm.", { names: [{ piece: "P3", name: "the Arm" }] });

  assert.match(await told("P2"), /^- P2 lower panel\..*The user's own name for it: "the tail"\./);
  assert.doesNotMatch(await told("P3"), /own name/);
});

test("anything heard about a piece the Anatomy doesn't have is left out, and the turn still stands", async () => {
  const { store, threadId, say } = await testerDisagreeing();

  await say("Hm.", { readings: [{ piece: "P99", reading: "a wing" }], joins: [{ pieces: ["P1"], one: true }], names: [{ piece: "", name: "x" }] });

  assert.deepEqual((await store.openThread(threadId)).claims, []);
});

test("when fCrit's reply breaks the turn contract, nothing heard in it is saved", async () => {
  const { store, threadId } = await testerDisagreeing();
  const client = fakeClient({ text: "And {M99}?", new_marks: [], heard: { ...nothingHeard, readings: [{ piece: "P2", reading: "a shadow" }] } });

  const res = await takeTurn(client, store, { threadId, message: "A shadow.", marks: [] }, { knowledge: KB });

  assert.equal(res.status, 502);
  assert.deepEqual((await store.openThread(threadId)).claims, []);
});

test("a different reading of a disputed plain piece has to be shown in its own right", async () => {
  const { say, told } = await testerDisagreeing();
  const [a, b, c] = [circle(), circle(), circle()];
  await say("It's a brace.", { readings: [{ piece: "P3", reading: "a brace" }] });

  await say(`This {${a.id}} is a handle.`, { readings: [{ piece: "P3", reading: "a handle" }] }, { marks: [a] });
  assert.match(await told("P3"), /yet to be shown: it is "a handle"/);
  assert.doesNotMatch(await told("P3"), /replaces yours/);

  await say(`Here {${b.id}}.`, { readings: [{ piece: "P3", reading: "a handle" }] }, { marks: [b] });
  await say(`This {${c.id}} is a wing.`, { readings: [{ piece: "P3", reading: "a wing" }] }, { marks: [c] });
  assert.match(await told("P3"), /replaces yours: "a handle"\. .*yet to be shown: it is "a wing"/, "an accepted reading stands until the next is shown");
});

test("a tester who comes round to fCrit's reading ends the dispute", async () => {
  const { say, told } = await testerDisagreeing();
  await say("It's a brace, and one with the arm.", { readings: [{ piece: "P3", reading: "a brace" }], joins: [{ pieces: ["P3", "P4"], one: true }] });

  await say("Oh, it is the front leg.", { readings: [{ piece: "P3", reading: "the front leg" }], joins: [{ pieces: ["P3", "P4"], one: false }] });

  assert.doesNotMatch(await told("P3"), /Disputed|replaces/);
});

test("pointing at fCrit's own circle doesn't show a disputed plain piece", async () => {
  const { store, threadId, say, told } = await testerDisagreeing();
  const heard = { readings: [{ piece: "P3", reading: "a brace" }] };
  const asking = fakeClient({ text: "Around here {N1}?", new_marks: [{ id: "N1", box: [10, 10, 60, 60] }], heard: { ...nothingHeard, ...heard } });
  const { body } = await takeTurn(asking, store, { threadId, message: "It's a brace.", marks: [] }, { knowledge: KB });

  await say(`Yes {${body.turn.marks[0].id}}.`, heard);

  assert.doesNotMatch(await told("P3"), /replaces yours/);
});
