// The text of a turn: the marks in it, and the spans of it that can be kept as Insights.
import { test } from "node:test";
import assert from "node:assert/strict";
import { A, B, MARK_CASES, SPAN_CASES } from "./turn-text.cases.mjs";
import { markIds, pieces, renameMarks, spanToKeep, typedText } from "./turn-text.mjs";

test("markIds gives the marks a text points at, in order", () => {
  for (const { text, marks } of MARK_CASES) assert.deepEqual(markIds(text), marks, text);
});

test("spanToKeep gives the span to keep, trimmed to its words, or why it is refused", () => {
  for (const { name, text, kept, start, end, expect } of SPAN_CASES) assert.deepEqual(spanToKeep(text, start, end, kept), expect, name);
});

test("pieces cuts a text into words and marks, each with the character it starts at", () => {
  assert.deepEqual(pieces(`I like this {${A}} curve.`), [
    { words: "I like this ", start: 0 },
    { mark: A, start: 12 },
    { words: " curve.", start: 50 },
  ]);
  assert.deepEqual(pieces(`🪑 {${A}}{${B}}`), [
    { words: "🪑 ", start: 0 },
    { mark: A, start: 2 },
    { mark: B, start: 40 },
  ]);
  assert.deepEqual(pieces("No marks here."), [{ words: "No marks here.", start: 0 }]);
  assert.deepEqual(pieces(""), []);
});

test("typedText turns typed braces into parentheses, so typing never makes a mark", () => {
  assert.equal(typedText("use {curly} here"), "use (curly) here");
  assert.deepEqual(markIds(typedText(`{${A}}`)), []);
});

test("renameMarks writes each mark back under the name it is given, and leaves the others", () => {
  const tagOf = new Map([[A, "M1"]]);
  assert.equal(renameMarks(`I like this {${A}} more than {${B}}.`, (id) => tagOf.get(id)), `I like this {M1} more than {${B}}.`);
  assert.equal(renameMarks("No marks here.", () => "M1"), "No marks here.");
});
