// A free stand-in for the model client, for trying the page locally (FCRIT_STAND_IN=1).
// It answers the Anatomy pass with one piece, and a turn with a fixed reply that points at the
// user's newest mark and adds one new mark in the middle of the photo. A message containing
// "bad tag" or "bad json" gets a reply that breaks the turn contract, to see the error.
// It reads the photo size from the request text, so it follows the wording in server/engine.mjs and
// server/anatomy.mjs; if that wording changes, the stand-in throws and the page shows a server error.

import { ANATOMY_INSTRUCTIONS } from "./anatomy.mjs";

const reply = (text) => ({
  finalMessage: async () => {
    await new Promise((r) => setTimeout(r, 600));
    return {
      model: "stand-in",
      stop_reason: "end_turn",
      content: [{ type: "text", text }],
      usage: { input_tokens: 0, output_tokens: 0 },
    };
  },
});

const textOf = (request) =>
  request.messages.flatMap((m) => m.content).filter((b) => b.type === "text").map((b) => b.text).join("\n");

function anatomyReply(request) {
  const [, w, h] = textOf(request).match(/(\d+) x (\d+)/).map(Number);
  return {
    artefact: { kind: "stand-in artefact", level: "plain" },
    pieces: [{ id: "P1", name: "middle", level: "plain", box: { x1: w / 4, y1: h / 4, x2: (3 * w) / 4, y2: (3 * h) / 4 }, merges_with: [], note: "" }],
  };
}

function turnReply(request) {
  const text = textOf(request);
  const [, w, h] = text.match(/The photo is (\d+) x (\d+)/).map(Number);
  const message = text.slice(text.lastIndexOf("The user's new message"));
  if (/bad json/i.test(message)) return '{"text": "Half a reply';
  if (/bad tag/i.test(message)) return JSON.stringify({ text: "Look at this {M99}.", new_marks: [] });
  const tags = [...message.matchAll(/\{(M\d+)\}/g)].map((m) => m[1]);
  const box = [Math.round(w * 0.4), Math.round(h * 0.4), Math.round(w * 0.6), Math.round(h * 0.6)];
  return JSON.stringify({
    text: tags.length
      ? `(Stand-in) What is it about this {${tags.at(-1)}} that holds you? Does it carry into {N1}?`
      : "(Stand-in) Which part do you mean? Could you circle it {N1}?",
    new_marks: [{ id: "N1", box }],
  });
}

/** A client with the model client's messages.stream, answering for free. */
export const createStandInClient = () => ({
  messages: {
    stream(request) {
      const system = typeof request.system === "string" ? request.system : request.system.map((b) => b.text).join("");
      return reply(system === ANATOMY_INSTRUCTIONS ? JSON.stringify(anatomyReply(request)) : turnReply(request));
    },
  },
});
