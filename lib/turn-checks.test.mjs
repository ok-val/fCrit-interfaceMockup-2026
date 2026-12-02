import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTurn } from "./turn-checks.mjs";

const KB = `**Line**: A line.
**Plain:** "a thin bit". **Expert:** "linear element", "a line moving through space".

**Static and dynamic axis**: Axes.
**Plain:** "tilted". **Expert:** "static axis", "diagonal axis".

**Contrast**: Difference.
**Plain:** "different". **Expert:** "contrast of curved and straight", "contrast in proportion".`;

// The canvas: M1 made by the user, M2 by fCrit.
const frame = {
  width: 800,
  height: 600,
  knowledge: KB,
  tags: [
    { tag: "M1", author: "user", cx: 200, cy: 200, r: 50 },
    { tag: "M2", author: "fcrit", cx: 600, cy: 400, r: 50 },
  ],
};
const check = (turn, extra = {}) => {
  const results = checkTurn(typeof turn === "string" ? turn : JSON.stringify(turn), { ...frame, ...extra });
  return Object.fromEntries(results.map((r) => [r.check, r]));
};
const say = (text, new_marks = []) => ({ text, new_marks });

test("a turn with one question or none passes; more than one goes to the owner, who judges whether they share one intention", () => {
  assert.equal(check(say("What about {M1} draws you?"))["one questioning intention"].ok, true);
  assert.equal(check(say("That piece is the apron."))["one questioning intention"].ok, true);
  const two = check(say("Where do you see it carry on? Could you circle the spot?"))["one questioning intention"];
  assert.equal(two.ok, null);
  assert.match(two.detail, /2 questions/);
  assert.match(two.detail, /owner/);
});

test("the contract checks pass a valid turn whose tags all resolve, and fail one that doesn't", () => {
  const good = check(say("You circled {M1}; does it carry into {N1}?", [{ id: "N1", box: [240, 180, 300, 240] }]));
  assert.equal(good["valid turn"].ok, true);
  assert.equal(good["tags resolve"].ok, true);

  const stray = check(say("What about {M5}?"))["tags resolve"];
  assert.equal(stray.ok, false);
  assert.match(stray.detail, /\{M5\} resolves to no mark/);
});

test("a reply that is not a turn fails the first check, and the rest are not checked", () => {
  const results = check("{oops");
  assert.equal(results["valid turn"].ok, false);
  for (const name of ["tags resolve", "one questioning intention"]) assert.equal(results[name].ok, null);
});

test("a new mark passes when it sits near a mark the user made, or is set beside one in the same sentence", () => {
  const near = check(say("Does it carry into {N1}?", [{ id: "N1", box: [240, 180, 300, 240] }]))["new marks follow the user"];
  assert.equal(near.ok, true);

  // Far from M1, but the sentence relates it to M1.
  const related = check(say("Is {N1} an answer to {M1}?", [{ id: "N1", box: [650, 60, 750, 140] }]))["new marks follow the user"];
  assert.equal(related.ok, true);

  // Far from M1, near only fCrit's own M2, and not related to anything the user marked.
  const leading = check(say("What about {N1} beside {M2}?", [{ id: "N1", box: [620, 300, 700, 360] }]))["new marks follow the user"];
  assert.equal(leading.ok, false);
  assert.match(leading.detail, /N1/);
});

test("with no new marks the check passes, and with no user marks to relate to it is left to the owner", () => {
  assert.equal(check(say("Which part?"))["new marks follow the user"].ok, true);
  const words = check(say("Could it be {N1}?", [{ id: "N1", box: [240, 180, 300, 240] }]), { tags: [] })["new marks follow the user"];
  assert.equal(words.ok, null);
  assert.match(words.detail, /owner/);
});

test("a turn that names a style, period, movement or maker on its own account fails, whatever the case", () => {
  assert.equal(check(say("What in {M1} gives you that?"))["no style labels"].ok, true);
  const labelled = check(say("That mid-century feel in {M1}: where does it come from, Eames or Bauhaus?"))["no style labels"];
  assert.equal(labelled.ok, false);
  assert.match(labelled.detail, /mid-century/i);
  assert.match(labelled.detail, /Eames/);
  assert.match(labelled.detail, /Bauhaus/);
  assert.equal(check(say("Is it scandinavian to you?"))["no style labels"].ok, false);
});

test("quoting the user's own label back passes; a label beyond theirs still fails", () => {
  const userWords = "This {a} feels really Scandinavian.";
  const quoted = check(say("What in {M1} makes it look Scandinavian to you?"), { userWords })["no style labels"];
  assert.equal(quoted.ok, true);
  assert.match(quoted.detail, /quotes the user's label: Scandinavian/);

  const added = check(say("Scandinavian, like Wegner? What in {M1} says so?"), { userWords })["no style labels"];
  assert.equal(added.ok, false);
  assert.match(added.detail, /Wegner/);
  assert.doesNotMatch(added.detail, /names Scandinavian/);
});

test("on an Artefact with lettering, a label the user didn't use is left to the owner: it may be the lettering quoted", () => {
  const lettering = check(say("The headline {M1}, the word Bauhaus in heavy capitals: what holds you there?"), { hasLettering: true })["no style labels"];
  assert.equal(lettering.ok, null);
  assert.match(lettering.detail, /Bauhaus/);
  assert.match(lettering.detail, /lettering/);
});

test("an ordinary word that contains a label's letters is not a label", () => {
  // "deco" in "decoration", "shaker" as a word inside "saltshaker" are not labels.
  assert.equal(check(say("Is the decoration in {M1} what holds you?"))["no style labels"].ok, true);
});

test("formal terms from the knowledge base pass and are listed; critique terms from outside it fail", () => {
  const inKb = check(say("You called {M1} skinny; would 'a line moving through space' fit, or is it a diagonal axis?"))["vocabulary in knowledge base"];
  assert.equal(inKb.ok, true);
  assert.match(inKb.detail, /a line moving through space/);
  assert.match(inKb.detail, /diagonal axis/);

  const outside = check(say("Is {M1} the focal point, sitting on the golden ratio?"))["vocabulary in knowledge base"];
  assert.equal(outside.ok, false);
  assert.match(outside.detail, /focal point/);
  assert.match(outside.detail, /golden ratio/);

  assert.equal(check(say("Which part do you mean?"))["vocabulary in knowledge base"].ok, true);
});

test("a known outside term passes when the knowledge base itself uses it", () => {
  const knowledge = `${KB}\n\n**Orientation**: Height or length.\n**Plain:** "tall". **Expert:** "vertical / horizontal emphasis".`;
  assert.equal(check(say("Is it the vertical emphasis of {M1}?"), { knowledge })["vocabulary in knowledge base"].ok, true);
  assert.equal(check(say("Where is the harmony in {M1}?"), { knowledge })["vocabulary in knowledge base"].ok, false);
});
