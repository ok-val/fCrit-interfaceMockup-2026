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
const other = { id: "m2", cx: 30, cy: 40, r: 6 };
const NONE = { sending: null, text: "", marks: [] };

// A page, and the same browser after a reload.
function page(storage = browser()) {
  return { drafts: createDrafts(storage), reload: () => page(storage) };
}

test("a Thread's draft comes back as it was, also after a reload", () => {
  const { drafts, reload } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle] });
  assert.deepEqual(reload().drafts.of("t1"), { sending: null, text: "this {m1} leans", marks: [circle] });
});

test("each Thread has its own draft, or none", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "one", marks: [] });
  drafts.write("t2", { text: "{m1} ", marks: [circle] });
  assert.deepEqual(drafts.of("t1"), { sending: null, text: "one", marks: [] });
  assert.deepEqual(drafts.of("t2"), { sending: null, text: "{m1} ", marks: [circle] });
  assert.deepEqual(drafts.of("t3"), NONE);
  assert.equal(drafts.has("t1"), true);
  assert.equal(drafts.has("t2"), true, "a message that is only a circle is a draft");
  assert.equal(drafts.has("t3"), false);
});

test("a draft emptied by deleting is no draft", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "one", marks: [] });
  drafts.write("t1", { text: "", marks: [] });
  assert.equal(drafts.has("t1"), false);
});

test("signing out clears every draft", () => {
  const { drafts, reload } = page();
  drafts.write("t1", { text: "one", marks: [] });
  drafts.write("t2", { text: "two", marks: [] });
  drafts.clear();
  assert.equal(reload().drafts.has("t1"), false);
  assert.equal(reload().drafts.has("t2"), false);
});

test("a browser that keeps nothing still has its drafts until the page is left, and gives no error", () => {
  const refusing = { getItem: () => { throw new Error("off"); }, setItem: () => { throw new Error("off"); }, removeItem: () => { throw new Error("off"); } };
  const drafts = createDrafts(refusing);
  drafts.write("t1", { text: "this {m1} leans", marks: [circle] });
  assert.deepEqual(drafts.send("t1"), { message: "this {m1} leans", marks: [circle] });
  drafts.notSaved("t1");
  assert.deepEqual(drafts.of("t1"), { sending: null, text: "this {m1} leans", marks: [circle] });
  assert.equal(createDrafts(refusing).has("t1"), false, "gone after a reload");
  drafts.clear();
  assert.equal(drafts.has("t1"), false);
});

test("something unreadable in the browser is no draft", () => {
  const storage = browser();
  storage.setItem("fcrit:drafts", "not json");
  assert.deepEqual(createDrafts(storage).of("t1"), NONE);
});

test("a draft kept before a message could be on its way still opens", () => {
  const storage = browser();
  storage.setItem("fcrit:drafts", JSON.stringify({ t1: { text: "this {m1} leans", marks: [circle] } }));
  assert.deepEqual(createDrafts(storage).of("t1"), { sending: null, text: "this {m1} leans", marks: [circle] });
});

test("sending puts the message on its way, with the circles it uses, and empties the box", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle, other] });
  assert.deepEqual(drafts.send("t1"), { message: "this {m1} leans", marks: [circle] });
  assert.deepEqual(drafts.of("t1"), { sending: "this {m1} leans", text: "", marks: [circle] });
  assert.equal(drafts.has("t1"), true);
});

test("the circles sent are in the order the message points at them", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "{m2} and {m1}, then {m2} again", marks: [circle, other] });
  assert.deepEqual(drafts.send("t1").marks, [other, circle]);
});

test("there is nothing to send without a message, or while one is on its way", () => {
  const { drafts } = page();
  assert.equal(drafts.send("t1"), null);
  drafts.write("t1", { text: "", marks: [circle] });
  assert.equal(drafts.send("t1"), null, "a circle not in a message is not sent");
  drafts.write("t1", { text: "one", marks: [circle] });
  drafts.send("t1");
  drafts.write("t1", { text: "two", marks: [circle] });
  assert.equal(drafts.send("t1"), null);
  assert.deepEqual(drafts.of("t1"), { sending: "one", text: "two", marks: [] });
});

test("a saved message leaves its draft, with the circles it used", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle, other] });
  drafts.send("t1");
  drafts.write("t1", { text: "and the {m2} leg", marks: [circle, other] }); // written while waiting
  assert.deepEqual(drafts.of("t1").marks, [circle, other], "the message on its way still holds its circle");
  drafts.saved("t1");
  assert.deepEqual(drafts.of("t1"), { sending: null, text: "and the {m2} leg", marks: [other] });
});

test("a saved message with nothing written since leaves no draft", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle] });
  drafts.send("t1");
  drafts.saved("t1");
  assert.equal(drafts.has("t1"), false);
});

test("a message that was not saved goes back in front of what was written since", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle] });
  drafts.send("t1");
  drafts.notSaved("t1");
  assert.deepEqual(drafts.of("t1"), { sending: null, text: "this {m1} leans", marks: [circle] });

  drafts.send("t1");
  drafts.write("t1", { text: "and the leg", marks: [circle] });
  drafts.notSaved("t1");
  assert.deepEqual(drafts.of("t1"), { sending: null, text: "this {m1} leans and the leg", marks: [circle] });
});

test("a Thread's message is on its way whatever is written in another Thread meanwhile", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle] });
  drafts.send("t1");
  drafts.write("t2", { text: "elsewhere {m2}", marks: [other] });
  drafts.saved("t1");
  assert.equal(drafts.has("t1"), false);
  assert.deepEqual(drafts.of("t2"), { sending: null, text: "elsewhere {m2}", marks: [other] });
});

test("after a reload, a message on its way that the Thread now holds as the user's last turn was saved", () => {
  const { drafts, reload } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle] });
  drafts.send("t1");
  drafts.write("t1", { text: "{m2} ", marks: [circle, other] }); // drawn while waiting
  const after = reload().drafts;
  after.loaded("t1", "this {m1} leans");
  assert.deepEqual(after.of("t1"), { sending: null, text: "{m2} ", marks: [other] });
});

test("after a reload, a message on its way that the Thread does not hold goes back in the box", () => {
  const { drafts, reload } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle] });
  drafts.send("t1");
  drafts.write("t1", { text: "and the leg", marks: [circle] });

  const neverSaid = reload().drafts;
  neverSaid.loaded("t1", null);
  assert.deepEqual(neverSaid.of("t1"), { sending: null, text: "this {m1} leans and the leg", marks: [circle] });
});

test("after a reload, an earlier turn with other words does not count as the message", () => {
  const { drafts, reload } = page();
  drafts.write("t1", { text: "yes", marks: [] });
  drafts.send("t1");
  const after = reload().drafts;
  after.loaded("t1", "no");
  assert.deepEqual(after.of("t1"), { sending: null, text: "yes", marks: [] });
});

test("a Thread loaded again while its message is on its way leaves the message on its way", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "yes", marks: [] });
  drafts.send("t1");
  drafts.loaded("t1", "yes"); // an earlier turn, said in the same words
  assert.deepEqual(drafts.of("t1"), { sending: "yes", text: "", marks: [] });
});

test("signing out forgets a message on its way", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "yes", marks: [] });
  drafts.send("t1");
  drafts.clear();
  drafts.saved("t1");
  assert.deepEqual(drafts.of("t1"), NONE);
});

test("a browser that drops what it is given, without an error, still writes and sends", () => {
  const dropping = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const drafts = createDrafts(dropping);
  drafts.write("t1", { text: "yes", marks: [] });
  assert.deepEqual(drafts.send("t1"), { message: "yes", marks: [] });
  drafts.saved("t1");
  assert.equal(drafts.has("t1"), false);
});

test("a full browser keeps the drafts it had, and still writes and sends until the page is left", () => {
  const storage = browser();
  createDrafts(storage).write("t1", { text: "one", marks: [] });
  const full = { ...storage, setItem: () => { throw new Error("full"); } };
  const drafts = createDrafts(full);
  drafts.write("t1", { text: "one more", marks: [] });
  assert.deepEqual(drafts.send("t1"), { message: "one more", marks: [] });
  assert.deepEqual(createDrafts(full).of("t1"), { sending: null, text: "one", marks: [] }, "as last kept, after a reload");
});

test("a saved message leaves its draft also when another tab loaded the Thread while it was on its way", () => {
  const { drafts, reload } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle] });
  drafts.send("t1");
  reload().drafts.loaded("t1", null); // the other tab, before the turn was saved
  drafts.saved("t1");
  assert.equal(drafts.has("t1"), false);
});

// Ticket 16: a new circle goes into the message at once, so a draft holds no circle outside it.

test("a draft holds a circle only while the message in the box contains it", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "this {m1} leans", marks: [circle, other] });
  assert.deepEqual(drafts.of("t1").marks, [circle], "a circle the message does not contain is not held");
  drafts.write("t1", { text: "this leans", marks: [circle, other] });
  assert.deepEqual(drafts.of("t1").marks, [], "deleted from the message, it leaves the draft");
  drafts.write("t1", { text: "this {m1} leans", marks: [circle, other] });
  assert.deepEqual(drafts.of("t1").marks, [circle], "and comes back with it");
});

test("a draft kept when a circle could wait outside its message opens without those circles, and with its words", () => {
  const storage = browser();
  storage.setItem("fcrit:drafts", JSON.stringify({
    t1: { text: "this {m1} leans", marks: [circle, other] },
    t2: { text: "", marks: [other] },
  }));
  const drafts = createDrafts(storage);
  assert.deepEqual(drafts.of("t1"), { sending: null, text: "this {m1} leans", marks: [circle] });
  assert.equal(drafts.has("t2"), false, "unplaced circles alone are no draft");

  drafts.write("t1", { text: "this {m1} leans back", marks: [circle] });
  assert.deepEqual(JSON.parse(storage.getItem("fcrit:drafts")).t1.marks, [circle], "gone from storage at the next change");
});

test("the kept draft keeps the space at its end, and a sent message is trimmed", () => {
  const { drafts, reload } = page();
  drafts.write("t1", { text: "this {m1} ", marks: [circle] });
  assert.equal(reload().drafts.of("t1").text, "this {m1} ");
  assert.deepEqual(drafts.send("t1"), { message: "this {m1}", marks: [circle] });
  assert.equal(drafts.of("t1").sending, "this {m1}");
});

test("a box of only spaces is no draft, and is not sent", () => {
  const { drafts } = page();
  drafts.write("t1", { text: "  \n ", marks: [] });
  assert.equal(drafts.has("t1"), false);
  assert.equal(drafts.send("t1"), null);
});
