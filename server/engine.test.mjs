import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { normalisePhoto } from "./photo.mjs";
import { runTurn, boxToCircle } from "./engine.mjs";

const photoOf = async (width, height) =>
  normalisePhoto(await sharp({ create: { width, height, channels: 3, background: "#b0a090" } }).png().toBuffer());

const anatomy = {
  artefact: { kind: "side chair", level: "plain" },
  pieces: [
    { id: "P1", name: "backrest", level: "plain", box: { x1: 300, y1: 100, x2: 600, y2: 400 }, merges_with: [], note: "" },
    { id: "P2", name: "back lower panel", level: "reads as", box: { x1: 450, y1: 500, x2: 600, y2: 580 }, merges_with: ["P1"], note: "Seems to continue the backrest." },
  ],
};

const mark = (id, cx, cy, r, extra = {}) => ({ id, cx, cy, r, author: "user", thread: "Thread 1", turn: 1, insights: [], ...extra });

// A stand-in for the model client: records each request and replies with the given JSON.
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
            usage: { input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 5000, cache_creation_input_tokens: 0 },
          }),
        };
      },
    },
  };
}

const KB = "# Formal Vocabulary\n\n**Line**: a line.";

test("the model's tags come back as the stored marks' ids, and its new marks keep their boxes", async () => {
  const photo = await photoOf(800, 600);
  const client = fakeClient({
    text: "You said this {M2} feels calm. Does that carry into {N1}?",
    new_marks: [{ id: "N1", box: [100, 100, 200, 220] }],
  });

  const result = await runTurn(client, {
    photo,
    anatomy,
    knowledge: KB,
    marks: [mark("mk-a", 200, 200, 60), mark("mk-b", 500, 300, 80, { turn: 2 })],
    thread: [{ author: "user", text: "Look at {mk-a}." }],
    message: "This {mk-b} feels calm.",
  });

  assert.equal(result.turn.text, "You said this {mk-b} feels calm. Does that carry into {N1}?");
  assert.deepEqual(result.turn.new_marks, [{ id: "N1", box: [100, 100, 200, 220] }]);
  assert.equal(result.tagged.text, "You said this {M2} feels calm. Does that carry into {N1}?");
});

const textOf = (request) =>
  request.messages.flatMap((m) => m.content).filter((b) => b.type === "text").map((b) => b.text).join("\n");
const images = (request) => request.messages.flatMap((m) => m.content).filter((b) => b.type === "image");

test("the model is sent the knowledge base in the cached instructions, the Anatomy with levels, the Snapshot, and the Thread in tags", async () => {
  const photo = await photoOf(800, 600);
  const client = fakeClient({ text: "Which part do you mean?", new_marks: [] });

  await runTurn(client, {
    photo,
    anatomy,
    knowledge: KB,
    marks: [mark("mk-a", 200, 200, 60, { insights: ["noodle-y"] })],
    thread: [{ author: "user", text: "Look at {mk-a}." }, { author: "fcrit", text: "What about {mk-a} holds you?" }],
    message: "The bend.",
  });

  const [request] = client.requests;
  const system = request.system.map((b) => b.text).join("");
  assert.ok(system.includes("**Line**: a line."), "the whole knowledge base is in the instructions");
  assert.deepEqual(request.system.at(-1).cache_control, { type: "ephemeral" }, "the instructions are cached");

  const text = textOf(request);
  assert.match(text, /800 x 600/);
  assert.match(text, /P2 back lower panel\. Level: reads as\..*Continuous with P1\..*Seems to continue the backrest\./);
  assert.match(text, /M1: made by the user in Thread 1, turn 1\. Insights: "noodle-y"\./);
  assert.match(text, /\(turn 1\) The user: Look at \{M1\}\.\n\(turn 2\) fCrit: What about \{M1\} holds you\?/);
  assert.match(text, /new message \(turn 3\):\nThe bend\./);
  assert.ok(!text.includes("mk-a"), "mark ids stay on the server");
  assert.equal(images(request).length, 2, "the photo and the Snapshot");
});

test("with no marks on the canvas only the photo is sent, and the model is told so", async () => {
  const photo = await photoOf(800, 600);
  const client = fakeClient({ text: "Which part do you mean?", new_marks: [] });

  await runTurn(client, { photo, anatomy, knowledge: KB, marks: [], thread: [], message: "Is this a good chair?" });

  assert.equal(images(client.requests[0]).length, 1);
  assert.match(textOf(client.requests[0]), /No marks on the canvas yet\./);
});

test("a reply that breaks the contract fails visibly, saying why", async () => {
  const photo = await photoOf(800, 600);
  const input = { photo, anatomy, knowledge: KB, marks: [mark("mk-a", 200, 200, 60)], thread: [], message: "I like {mk-a}." };
  const run = (reply) => runTurn(fakeClient(reply), input);

  await assert.rejects(run("not json"), /not a valid turn/);
  await assert.rejects(run({ text: "And {M7}?", new_marks: [] }), /\{M7\} resolves to no mark/);
  await assert.rejects(run({ text: "What about here?", new_marks: [{ id: "N1", box: [1, 2, 3, 4] }] }), /N1 is never placed in the text/);
  await assert.rejects(run({ text: "And {N1}?", new_marks: [{ id: "N1", box: [100, 100, 900, 200] }] }), /N1: box runs outside the 800 x 600 photo/);
  await assert.rejects(run({ text: "And {N1}?", new_marks: [{ id: "N1", box: [300, 100, 200, 200] }] }), /N1: box is not x1,y1 top left/);
  await assert.rejects(run({ text: "And {N1}?", new_marks: [{ id: "N1", box: [1, 2, 3] }] }), /N1: box has 3 numbers/);
});

test("a new mark's box becomes a soft circle centred on it, a little larger than the box", async () => {
  const c = boxToCircle([100, 200, 300, 260]);
  assert.deepEqual([c.cx, c.cy], [200, 230]);
  assert.ok(c.r > 100 && c.r < 130, `r ${c.r} takes in the box's long side with a little room`);
});
