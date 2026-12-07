import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { parseVocabulary, threeOrders, baselineFor, isHit, summarise } from "./recall.mjs";

const KB = fs.readFileSync(path.join(import.meta.dirname, "..", "..", "knowledge", "formal-vocabulary.md"), "utf8");

test("the knowledge base splits into its 90 entries, in file order, each with its whole text", () => {
  const { entries } = parseVocabulary(KB);
  assert.equal(entries.length, 90);
  assert.equal(entries[0].term, "Line");
  assert.equal(entries[89].term, "Visual weight");
  const tension = entries.find((e) => e.term === "Tension");
  assert.match(tension.text, /^\*\*Tension\*\*: The charged relationship/);
  assert.match(tension.text, /\*\*Joins:\*\* axis, plane surface, accent, space\.$/);
  // Headings and section notes are not entries.
  assert.ok(entries.every((e) => !e.text.includes("#")));
});

const nine = Array.from({ length: 9 }, (_, i) => ({ term: `E${i + 1}`, text: `**E${i + 1}**: x` }));

test("three orders rotate the thirds (A = 1,2,3; B = 2,3,1; C = 3,1,2), so every entry sits once at the start, middle and end", () => {
  const orders = threeOrders(nine);
  const terms = (o) => o.entries.map((e) => e.term).join(" ");
  assert.deepEqual(orders.map((o) => o.name), ["A", "B", "C"]);
  assert.equal(terms(orders[0]), "E1 E2 E3 E4 E5 E6 E7 E8 E9");
  assert.equal(terms(orders[1]), "E4 E5 E6 E7 E8 E9 E1 E2 E3");
  assert.equal(terms(orders[2]), "E7 E8 E9 E1 E2 E3 E4 E5 E6");
  // Where each entry sits, per order.
  assert.deepEqual(orders.map((o) => o.positionOf.get("E1")), ["start", "end", "middle"]);
  assert.deepEqual(orders.map((o) => o.positionOf.get("E5")), ["middle", "start", "end"]);
  assert.deepEqual(orders.map((o) => o.positionOf.get("E9")), ["end", "middle", "start"]);
});

test("on the real knowledge base each third holds 30 entries", () => {
  const [a] = threeOrders(parseVocabulary(KB).entries);
  const count = (pos) => [...a.positionOf.values()].filter((p) => p === pos).length;
  assert.deepEqual([count("start"), count("middle"), count("end")], [30, 30, 30]);
});

test("the baseline is the correct entry plus two before and two after, in file order; at the ends, the nearest four", () => {
  const terms = (i) => baselineFor(nine, i).map((e) => e.term).join(" ");
  assert.equal(terms(4), "E3 E4 E5 E6 E7");
  assert.equal(terms(0), "E1 E2 E3 E4 E5");
  assert.equal(terms(1), "E1 E2 E3 E4 E5");
  assert.equal(terms(8), "E5 E6 E7 E8 E9");
  assert.equal(terms(7), "E5 E6 E7 E8 E9");
});

test("a hit is the entry's term, ignoring case, spacing and bold; a different entry is a miss", () => {
  assert.equal(isHit("Tension", "Tension"), true);
  assert.equal(isHit("  tension. ", "Tension"), true);
  assert.equal(isHit("**Tension**", "Tension"), true);
  assert.equal(isHit("Surface tension", "Tension"), false);
  assert.equal(isHit("", "Tension"), false);
});

// 20 targets, each run in the baseline and at all three positions.
const run = (missesAt) =>
  Array.from({ length: 20 }, (_, i) => `T${i}`).flatMap((target, i) =>
    ["baseline", "start", "middle", "end"].map((condition) => ({
      target,
      condition,
      picked: (missesAt[condition] ?? 0) > i ? "Other" : target,
    })),
  );

test("passes when every position is no more than 5 points below the baseline", () => {
  const s = summarise(run({ middle: 1 }));
  assert.deepEqual(s.rates, { baseline: 100, start: 100, middle: 95, end: 100 });
  assert.equal(s.passes, true);
});

test("fails when any position is more than 5 points below the baseline, and lists the misses", () => {
  const s = summarise(run({ baseline: 1, middle: 4 }));
  assert.deepEqual(s.rates, { baseline: 95, start: 100, middle: 80, end: 100 });
  assert.equal(s.passes, false);
  assert.deepEqual(s.failing, ["middle"]);
  assert.equal(s.misses.filter((m) => m.condition === "middle").length, 4);
  assert.deepEqual(s.misses[0], { target: "T0", condition: "baseline", picked: "Other" });
});

test("a position doing better than the baseline still passes", () => {
  const s = summarise(run({ baseline: 3 }));
  assert.equal(s.rates.baseline, 85);
  assert.equal(s.passes, true);
});
