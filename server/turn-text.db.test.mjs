// The database's copy of the rules about a turn's text (save_turn, keep_insight, span_words in
// supabase/migrations), run against the same table of cases as shared/turn-text.mjs. If the
// module and the SQL stop agreeing, one of the two tests fails.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createTestDb, invite, asTester } from "./testing/test-db.mjs";
import { A, B, MARK_CASES, SPAN_CASES } from "../shared/turn-text.cases.mjs";

let db, userId, threadId;
const call = async (sql, params = []) => (await asTester(db, userId, (tx) => tx.query(sql, params))).rows;

// A tester's Artefact whose first turn makes the two marks the cases point at.
before(async () => {
  db = await createTestDb();
  userId = await invite(db);
  const artefactId = randomUUID();
  const path = `${userId}/${artefactId}.jpg`;
  await call("insert into storage.objects (bucket_id, name, data) values ('photos', $1, $2)", [path, Buffer.from("jpeg")]);
  const anatomy = { artefact: { kind: "chair", level: "plain" }, pieces: [] };
  [{ r: { thread_id: threadId } }] = await call("select public.create_artefact($1, $2, 800, 600, $3) as r", [artefactId, path, JSON.stringify(anatomy)]);
  const circles = [A, B].map((id) => ({ id, cx: 100, cy: 100, r: 30 }));
  await call("select public.save_turn($1, 'user', $2, $3)", [threadId, `{${A}} {${B}}`, JSON.stringify(circles)]);
});

/** Save a turn with this text; gives its number. */
const say = async (text) => (await call("select public.save_turn($1, 'fcrit', $2, '[]') as r", [threadId, text]))[0].r.n;
const keepInsight = async (n, { start, end }) =>
  (await call("select public.keep_insight($1, $2, $3, $4, $5) as r", [randomUUID(), threadId, n, start, end]))[0].r;

test("save_turn records the marks a turn points at as the module finds them", async () => {
  for (const { text, marks } of MARK_CASES) {
    const n = await say(text);
    const rows = await call(
      "select r.mark_id from public.mark_references r join public.turns t on t.id = r.turn_id where t.thread_id = $1 and t.n = $2",
      [threadId, n],
    );
    assert.deepEqual(rows.map((r) => r.mark_id).sort(), [...new Set(marks)].sort(), text);
  }
});

test("keep_insight keeps or refuses a span as the module does, with the same phrase", async () => {
  for (const { name, text, kept, start, end, expect } of SPAN_CASES) {
    const n = await say(text);
    for (const span of kept) assert.ok((await keepInsight(n, span)).id, `${name}: the phrase already kept`);
    // The page trims a highlight before sending it, so the database is sent the span to keep.
    const result = await keepInsight(n, expect.refused ? { start, end } : expect);
    if (expect.refused) {
      assert.equal(result.refused, expect.refused, name);
      continue;
    }
    assert.ok(result.id, `${name}: ${JSON.stringify(result)}`);
    // The highlight as it was made has the same words: the database trims what the module trims.
    for (const span of [expect, { start, end }]) {
      const [{ phrase }] = await call("select public.span_words($1, $2, $3) as phrase", [text, span.start, span.end]);
      assert.equal(phrase, expect.phrase, name);
    }
  }
});
