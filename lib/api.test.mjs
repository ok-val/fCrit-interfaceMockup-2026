// The two endpoints (upload, turn) with the model faked: what the page sends and gets back.
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { createArtefact, takeTurn } from "./api.mjs";

// A stand-in for the model client: records each request and replies with the given JSON (or raw text).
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
            usage: { input_tokens: 1000, output_tokens: 200 },
          }),
        };
      },
    },
  };
}

const piece = (id, merges_with, level = "reads as") => ({
  id, name: `piece ${id}`, level, box: { x1: 10, y1: 10, x2: 100, y2: 100 }, merges_with, note: "",
});

test("an uploaded photo comes back as a JPEG capped at 1024 px, with its Anatomy, continuity made two-way", async () => {
  const png = await sharp({ create: { width: 3000, height: 1500, channels: 4, background: "#a09080" } }).png().toBuffer();
  const client = fakeClient({
    artefact: { kind: "chair", level: "plain" },
    pieces: [piece("P1", ["P2"]), piece("P2", []), piece("P3", [], "plain")],
  });

  const res = await createArtefact(client, png);

  assert.equal(res.status, 200);
  assert.equal(res.body.photo.width, 1024);
  assert.equal(res.body.photo.height, 512);
  const meta = await sharp(Buffer.from(res.body.photo.b64, "base64")).metadata();
  assert.equal(meta.format, "jpeg");
  assert.deepEqual(res.body.anatomy.pieces.map((p) => p.merges_with), [["P2"], ["P1"], []]);
  assert.equal(client.requests.length, 1);
});

const KB = "# Formal Vocabulary\n\n**Line**: a line.";
const anatomy = { artefact: { kind: "chair", level: "plain" }, pieces: [piece("P1", [])] };

async function turnRequest(extra = {}) {
  const jpeg = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#a09080" } }).jpeg().toBuffer();
  return {
    photo: { b64: jpeg.toString("base64"), width: 800, height: 600 },
    anatomy,
    marks: [{ id: "u-1", cx: 200, cy: 200, r: 60, author: "user", turn: 1 }],
    thread: [],
    message: "I like this {u-1}.",
    ...extra,
  };
}

test("fCrit's turn comes back with its new marks as circles a little larger than their boxes, inline where it put them", async () => {
  const client = fakeClient({
    text: "What about this {M1} do you like, and does it carry into {N1}?",
    new_marks: [{ id: "N1", box: [400, 300, 500, 400] }],
  });

  const res = await takeTurn(client, await turnRequest(), { knowledge: KB });

  assert.equal(res.status, 200);
  const { turn } = res.body;
  assert.equal(turn.author, "fcrit");
  assert.equal(turn.marks.length, 1);
  const [made] = turn.marks;
  assert.equal(made.author, "fcrit");
  assert.equal(made.turn, 2);
  assert.equal(made.cx, 450);
  assert.equal(made.cy, 350);
  assert.ok(made.r > 50 && made.r < 65, `radius ${made.r} should be a little over half the box`);
  assert.equal(turn.text, `What about this {u-1} do you like, and does it carry into {${made.id}}?`);
  assert.notEqual(made.id, "u-1");
});

test("a reply with a tag that resolves to nothing comes back as an error saying so, with no turn", async () => {
  const client = fakeClient({ text: "Look at {M7}.", new_marks: [] });

  const res = await takeTurn(client, await turnRequest(), { knowledge: KB });

  assert.equal(res.status, 502);
  assert.equal(res.body.turn, undefined);
  assert.match(res.body.error, /fCrit's reply/);
  assert.ok(res.body.details.some((d) => d.includes("{M7} resolves to no mark")), res.body.details.join("; "));
});

test("a reply that is not valid turn JSON comes back as an error, with no turn", async () => {
  const client = fakeClient('{"text": "Look at this", ');

  const res = await takeTurn(client, await turnRequest(), { knowledge: KB });

  assert.equal(res.status, 502);
  assert.equal(res.body.turn, undefined);
  assert.ok(res.body.details.some((d) => d.startsWith("not a valid turn")), res.body.details.join("; "));
});

test("a message pointing at a mark the page didn't send is refused before the model is called", async () => {
  const client = fakeClient({ text: "Fine.", new_marks: [] });

  const res = await takeTurn(client, await turnRequest({ message: "This {u-9}." }), { knowledge: KB });

  assert.equal(res.status, 400);
  assert.match(res.body.error, /u-9/);
  assert.equal(client.requests.length, 0);
});

test("a request that is not a turn request is refused before the model is called", async () => {
  const client = fakeClient({ text: "Fine.", new_marks: [] });

  const res = await takeTurn(client, { message: "hello" }, { knowledge: KB });

  assert.equal(res.status, 400);
  assert.equal(client.requests.length, 0);
});

test("an upload that is not an image is refused before the model is called", async () => {
  const client = fakeClient({});

  const res = await createArtefact(client, Buffer.from("not a photo at all"));

  assert.equal(res.status, 400);
  assert.match(res.body.error, /image/);
  assert.equal(client.requests.length, 0);
});

test("an Anatomy reply that is not an Anatomy comes back as an error saying so", async () => {
  const png = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#a09080" } }).png().toBuffer();

  const res = await createArtefact(fakeClient({ artefact: "chair" }), png);

  assert.equal(res.status, 502);
  assert.equal(res.body.anatomy, undefined);
  assert.match(res.body.details[0], /not an Anatomy/);
});

test("a turn request whose photo is not the stated size is refused, so boxes stay in the photo's pixel frame", async () => {
  const client = fakeClient({ text: "Fine.", new_marks: [] });
  const request = await turnRequest();

  const res = await takeTurn(client, { ...request, photo: { ...request.photo, width: 1024 } }, { knowledge: KB });

  assert.equal(res.status, 400);
  assert.match(res.body.error, /photo/);
  assert.equal(client.requests.length, 0);
});
