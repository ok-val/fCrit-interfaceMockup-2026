import assert from "node:assert/strict";
import { test } from "node:test";
import { afterAdding, arrivalWindow, madeOrReturnedTo, nameOf, settle } from "./timeline-window.mjs";

// Days are in the designer's own time, so the times here are local.
const TODAY = "2026-12-07";
const at = (day) => `${day}T10:00`;
const turn = (n, day, text = "words") => ({ n, text, saidAt: at(day) });
const SITTINGS = ["2026-11-10", "2026-11-12", "2026-11-14"];

test("coming back shows the last two sittings before today, through today", () => {
  assert.deepEqual(arrivalWindow(SITTINGS, TODAY), { start: "2026-11-12", end: TODAY });
  assert.deepEqual(arrivalWindow([...SITTINGS, TODAY], TODAY), { start: "2026-11-12", end: TODAY }, "with work already done today");
});

test("coming back to an Artefact with one or two sittings, or none, shows everything", () => {
  assert.equal(arrivalWindow([], TODAY), null);
  assert.equal(arrivalWindow(["2026-11-14"], TODAY), null);
  assert.equal(arrivalWindow(["2026-11-12", "2026-11-14"], TODAY), null);
  assert.equal(arrivalWindow([TODAY], TODAY), null);
  assert.equal(arrivalWindow(["2026-11-12", "2026-11-14", TODAY], TODAY), null, "the last two and today are all there is");
});

test('"Today only" holds before anything is done today, and as the sitting builds up', () => {
  const todayOnly = { start: TODAY, end: TODAY };
  assert.deepEqual(settle(todayOnly, SITTINGS, TODAY), todayOnly);
  assert.deepEqual(settle(todayOnly, [...SITTINGS, TODAY], TODAY), todayOnly);
});

test("a window that takes in today is drawn in at its start only, and still ends today", () => {
  assert.deepEqual(settle({ start: "2026-11-11", end: TODAY }, SITTINGS, TODAY), { start: "2026-11-12", end: TODAY });
});

test("a window that ends before today is drawn in to the days with activity in it", () => {
  assert.deepEqual(settle({ start: "2026-11-11", end: "2026-11-13" }, SITTINGS, TODAY), { start: "2026-11-12", end: "2026-11-12" });
});

test("a window holding every day with activity, or none before today, is everything", () => {
  assert.equal(settle({ start: "2026-11-01", end: "2026-11-30" }, SITTINGS, TODAY), null);
  assert.equal(settle({ start: "2026-11-01", end: TODAY }, SITTINGS, TODAY), null);
  assert.equal(settle({ start: "2026-11-15", end: "2026-11-20" }, SITTINGS, TODAY), null);
  assert.equal(settle({ start: TODAY, end: TODAY }, [TODAY], TODAY), null, "today is all there is");
  assert.equal(settle(null, SITTINGS, TODAY), null);
});

test("adding something keeps a window that takes in today, and otherwise returns to everything", () => {
  const lastTwo = { start: "2026-11-12", end: TODAY };
  const todayOnly = { start: TODAY, end: TODAY };
  assert.equal(afterAdding(lastTwo, TODAY), lastTwo);
  assert.equal(afterAdding(todayOnly, TODAY), todayOnly);
  assert.equal(afterAdding({ start: "2026-11-10", end: "2026-11-12" }, TODAY), null);
  assert.equal(afterAdding(null, TODAY), null);
});

test("the window in force has a name", () => {
  assert.equal(nameOf(null, SITTINGS, TODAY), "everything");
  assert.equal(nameOf({ start: TODAY, end: TODAY }, SITTINGS, TODAY), "today");
  assert.equal(nameOf({ start: "2026-11-12", end: TODAY }, SITTINGS, TODAY), "last-2-sittings");
  assert.equal(nameOf({ start: "2026-11-12", end: "2026-11-14" }, SITTINGS, TODAY), "range", "it doesn't take in today");
  assert.equal(nameOf({ start: "2026-11-14", end: TODAY }, SITTINGS, TODAY), "range");
});

test("a Thread started in the window is shown before its first turn", () => {
  const todayOnly = { start: TODAY, end: TODAY };
  const threads = [
    { threadId: "old", startedAt: at("2026-11-10"), turns: [turn(1, "2026-11-10", "this {m1}")] },
    { threadId: "new", startedAt: at(TODAY), turns: [] },
    { threadId: "left-empty", startedAt: at("2026-11-12"), turns: [] },
    { threadId: "undated", startedAt: null, turns: [] },
  ];
  const shown = madeOrReturnedTo(todayOnly, threads, []);
  assert.deepEqual([...shown.threads], ["new"]);
  assert.deepEqual([...shown.marks], []);
});

test("a turn sent today stays in view in a window that takes in today, with its circles", () => {
  const threads = [
    { threadId: "old", startedAt: at("2026-11-10"), turns: [turn(1, "2026-11-10", "this {m1}")] },
    { threadId: "new", startedAt: at(TODAY), turns: [turn(1, TODAY, "and this {m2} beside {m1}")] },
  ];
  const shown = madeOrReturnedTo({ start: TODAY, end: TODAY }, threads, []);
  assert.deepEqual([...shown.threads], ["new"]);
  assert.deepEqual([...shown.marks].sort(), ["m1", "m2"], "a circle pointed at again is returned to");
});
