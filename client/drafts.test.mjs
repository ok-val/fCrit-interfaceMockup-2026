import assert from "node:assert/strict";
import { test } from "node:test";
import { createDrafts } from "./drafts.mjs";

// What the browser keeps, standing in for localStorage.
function browser() {
  const kept = new Map();
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, String(value)),
    removeItem: (key) => kept.delete(key),
  };
}

const circle = { id: "m1", cx: 10, cy: 20, r: 5 };

test("a Thread's draft comes back as it was, also after a reload", () => {
  const storage = browser();
  createDrafts(storage).keep("t1", { text: "this {m1} leans", marks: [circle] });
  assert.deepEqual(createDrafts(storage).of("t1"), { text: "this {m1} leans", marks: [circle] });
});

test("each Thread has its own draft, or none", () => {
  const drafts = createDrafts(browser());
  drafts.keep("t1", { text: "one", marks: [] });
  drafts.keep("t2", { text: "", marks: [circle] });
  assert.deepEqual(drafts.of("t1"), { text: "one", marks: [] });
  assert.deepEqual(drafts.of("t2"), { text: "", marks: [circle] });
  assert.deepEqual(drafts.of("t3"), { text: "", marks: [] });
  assert.equal(drafts.has("t1"), true);
  assert.equal(drafts.has("t2"), true, "a circle drawn and not yet dragged in is a draft");
  assert.equal(drafts.has("t3"), false);
});

test("a draft emptied, by sending or deleting, is no draft", () => {
  const drafts = createDrafts(browser());
  drafts.keep("t1", { text: "one", marks: [] });
  drafts.keep("t1", { text: "", marks: [] });
  assert.equal(drafts.has("t1"), false);
});

test("signing out clears every draft", () => {
  const storage = browser();
  const drafts = createDrafts(storage);
  drafts.keep("t1", { text: "one", marks: [] });
  drafts.keep("t2", { text: "two", marks: [] });
  drafts.clear();
  assert.equal(createDrafts(storage).has("t1"), false);
  assert.equal(createDrafts(storage).has("t2"), false);
});

test("a browser that keeps nothing, or holds something unreadable, gives no drafts and no error", () => {
  const refusing = { getItem: () => { throw new Error("off"); }, setItem: () => { throw new Error("off"); }, removeItem: () => { throw new Error("off"); } };
  const drafts = createDrafts(refusing);
  drafts.keep("t1", { text: "one", marks: [] });
  drafts.clear();
  assert.equal(drafts.has("t1"), false);

  const storage = browser();
  storage.setItem("fcrit:drafts", "not json");
  assert.deepEqual(createDrafts(storage).of("t1"), { text: "", marks: [] });
});
