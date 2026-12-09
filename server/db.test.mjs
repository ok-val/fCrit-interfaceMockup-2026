// The saving schema (supabase/migrations) as two invited testers would meet it through Supabase's
// API: row-level security, and the rules the save functions keep.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createTestDb, invite, asTester } from "./testing/test-db.mjs";

let db;
before(async () => {
  db = await createTestDb();
});

const call = (userId, sql, params = []) => asTester(db, userId, (tx) => tx.query(sql, params));
const ANATOMY = { artefact: { kind: "chair", level: "plain" }, pieces: [] };

// A tester's Artefact with a photo, one Thread, a user turn with a circle and fCrit's answer.
async function artefactWithTurns(userId) {
  const artefactId = randomUUID();
  const path = `${userId}/${artefactId}.jpg`;
  await call(userId, "insert into storage.objects (bucket_id, name, data) values ('photos', $1, $2)", [path, Buffer.from("jpeg")]);
  const { rows } = await call(userId, "select public.create_artefact($1, $2, 800, 600, $3) as r", [artefactId, path, JSON.stringify(ANATOMY)]);
  const threadId = rows[0].r.thread_id;
  const markId = randomUUID();
  await call(userId, "select public.save_turn($1, 'user', $2, $3)", [threadId, `I like this {${markId}}.`, JSON.stringify([{ id: markId, cx: 100, cy: 100, r: 30 }])]);
  await call(userId, "select public.save_turn($1, 'fcrit', $2, '[]')", [threadId, `What about this {${markId}}?`]);
  await call(userId, "select public.keep_insight($1, $2, 1, 0, 6)", [randomUUID(), threadId]);
  return { artefactId, threadId, markId, path };
}

const count = async (userId, table) => (await call(userId, `select count(*)::int as n from ${table}`)).rows[0].n;

test("a tester cannot read another tester's Artefacts, Threads, turns, marks, Mark References, Insights or photos", async () => {
  const ann = await invite(db);
  const ben = await invite(db);
  await artefactWithTurns(ann);

  for (const table of ["public.artefacts", "public.images", "public.threads", "public.turns", "public.marks", "public.mark_references", "public.insights", "storage.objects"]) {
    assert.equal(await count(ben, table), 0, `Ben sees Ann's ${table}`);
    assert.ok((await count(ann, table)) > 0, `Ann sees her own ${table}`);
  }
});

test("a tester cannot add turns, marks or Insights to another tester's Thread, through the save function or directly", async () => {
  const ann = await invite(db);
  const ben = await invite(db);
  const { threadId, markId } = await artefactWithTurns(ann);

  await assert.rejects(call(ben, "select public.save_turn($1, 'user', 'Mine now.', '[]')", [threadId]), /No such Thread/);
  await assert.rejects(call(ben, "insert into public.turns (thread_id, n, author, text) values ($1, 99, 'user', 'Mine now.')", [threadId]));
  await assert.rejects(call(ben, "insert into public.turns (owner, thread_id, n, author, text) values ($1, $2, 99, 'user', 'x')", [ann, threadId]));
  await assert.rejects(call(ben, "update public.marks set r = 1 where id = $1", [markId]));
  const bens = await artefactWithTurns(ben);
  await assert.rejects(
    call(ben, "insert into public.mark_references (turn_id, mark_id) select id, $1 from public.turns where thread_id = $2 and n = 1", [markId, bens.threadId]),
    /foreign key/,
  );
  const annsTurn = (await call(ann, "select id from public.turns where thread_id = $1 and n = 2", [threadId])).rows[0].id;
  await assert.rejects(call(ben, "insert into public.insights (id, turn_id, span_start, span_end) values ($1, $2, 0, 4)", [randomUUID(), annsTurn]), /foreign key/);
  await call(ben, "delete from public.insights where owner = $1", [ann]);
  assert.equal(await count(ann, "public.insights"), 1);
  const { rows } = await call(ann, "select public.open_thread($1) as t", [threadId]);
  assert.equal(rows[0].t.turns.length, 2);
});

test("an anonymous visitor reads nothing and can call none of the save functions", async () => {
  const ann = await invite(db);
  const { threadId } = await artefactWithTurns(ann);

  for (const table of ["public.artefacts", "public.turns", "public.marks", "public.mark_references", "public.insights"]) {
    await assert.rejects(call(null, `select count(*) from ${table}`), /permission denied/);
  }
  await assert.rejects(call(null, "select public.open_thread($1)", [threadId]), /permission denied/);
  await assert.rejects(call(null, "select public.latest_thread()"), /permission denied/);
  await assert.rejects(call(null, "select public.keep_insight($1, $2, 2, 0, 4)", [randomUUID(), threadId]), /permission denied/);
  await assert.rejects(call(null, "select public.start_thread($1)", [randomUUID()]), /permission denied/);
  await assert.rejects(call(null, "select public.move_bubble($1, 1, 1)", [threadId]), /permission denied/);
  await assert.rejects(call(null, "select public.remove_insight($1)", [randomUUID()]), /permission denied/);
  assert.equal(await count(null, "storage.objects"), 0);
});

test("a turn pointing at a mark that isn't on its Artefact is refused, and nothing of it is saved", async () => {
  const ann = await invite(db);
  const { threadId } = await artefactWithTurns(ann);
  const other = await artefactWithTurns(ann);
  const newMark = randomUUID();

  await assert.rejects(
    call(ann, "select public.save_turn($1, 'fcrit', $2, $3)", [
      threadId,
      `This {${newMark}} and that {${other.markId}}.`,
      JSON.stringify([{ id: newMark, cx: 10, cy: 10, r: 5 }]),
    ]),
    /not on this Artefact/,
  );
  const { rows } = await call(ann, "select public.open_thread($1) as t", [threadId]);
  assert.equal(rows[0].t.turns.length, 2);
  assert.equal(rows[0].t.marks.length, 1);
});

test("opening a Thread gives its turns in order and every mark with who made it, in which Thread and turn", async () => {
  const ann = await invite(db);
  const { artefactId, threadId, markId } = await artefactWithTurns(ann);

  const { rows } = await call(ann, "select public.open_thread($1) as t, public.latest_thread() as latest", [threadId]);
  const t = rows[0].t;
  assert.equal(rows[0].latest, threadId);
  assert.equal(t.artefact_id, artefactId);
  assert.deepEqual(t.anatomy, ANATOMY);
  assert.deepEqual([t.image.width, t.image.height], [800, 600]);
  assert.deepEqual(t.turns.map((u) => [u.n, u.author]), [[1, "user"], [2, "fcrit"]]);
  assert.deepEqual(t.marks, [{ id: markId, cx: 100, cy: 100, r: 30, author: "user", turn_n: 1, thread_n: 1 }]);
});

test("what a tester says about the Anatomy is theirs alone", async () => {
  const ann = await invite(db);
  const ben = await invite(db);
  const { threadId } = await artefactWithTurns(ann);
  const claims = JSON.stringify([{ kind: "name", pieces: ["P1"], words: "the tail", one: null, settled: true }]);
  const answer = (who) => call(who, "select public.save_fcrit_turn($1, 'I see.', '[]', 1, $2)", [threadId, claims]);

  await answer(ann);
  await assert.rejects(answer(ben), /No such Thread/);
  await assert.rejects(answer(null), /permission denied/);
  const annsTurn = (await call(ann, "select id from public.turns where thread_id = $1 and n = 1", [threadId])).rows[0].id;
  await assert.rejects(
    call(ben, "insert into public.anatomy_claims (turn_id, kind, pieces, words, settled) values ($1, 'name', '[\"P1\"]', 'x', true)", [annsTurn]),
    /foreign key/,
  );
  assert.equal(await count(ann, "public.anatomy_claims"), 1);
  assert.equal(await count(ben, "public.anatomy_claims"), 0);
});
