// The rules for an Artefact's name, shared by the page and the server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NAME_MAX_LENGTH, checkName } from "./artefact-name.mjs";

test("a name is saved trimmed", () => {
  assert.deepEqual(checkName("  Grandad's chair \n"), { name: "Grandad's chair" });
});

test("a name that is empty after trimming is refused", () => {
  assert.deepEqual(checkName(" \t "), { error: "A name can't be empty." });
  assert.deepEqual(checkName(""), { error: "A name can't be empty." });
});

test("a name can be 200 characters, counted as the database counts them, and no more", () => {
  assert.equal(NAME_MAX_LENGTH, 200);
  assert.deepEqual(checkName("a".repeat(200)), { name: "a".repeat(200) });
  assert.deepEqual(checkName("🪑".repeat(200)), { name: "🪑".repeat(200) }, "an emoji is one character");
  assert.deepEqual(checkName("a".repeat(201)), { error: "A name can be at most 200 characters." });
});
