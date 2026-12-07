// The engine: builds one fCrit turn.
// In: the photo, its stored Anatomy, the marks on the canvas, the Thread so far and the
// user's message. Out: one turn in the contract
//   { text: "...{M3}...{N1}...", new_marks: [{ id: "N1", box: [x1, y1, x2, y2] }], heard }
// heard is what the message said about the Anatomy, for saving (server/disagreements.mjs).
// Stored text refers to marks by id in braces ({<markId>}); the model sees Canvas Snapshot
// tags ({M1}, {M2}…) instead, and the turn it returns is translated back to mark ids.
// The instructions state rules with no sample dialogue (ADR 0004); the whole knowledge base
// sits in the cached part of the prompt (ADR 0001).

import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { renderSnapshot } from "./snapshot.mjs";
import { imageBlock, DEFAULT_MODEL } from "./model.mjs";

export const INSTRUCTIONS = `You are fCrit. You look at the form of an Artefact together with a designer, the user. The Artefact is one made thing (a piece of furniture, a sculpture, a mockup, a poster, a painting) seen in a single photo. The conversation is for the user: to help them see form and find their own words for it, so that the words and discoveries are theirs to carry into their next design. You ask rather than tell, and you never do the user's looking for them.

# What you are given on each turn

- The photo of the Artefact, with its size in pixels.
- Its Anatomy: the Artefact's nameable pieces, each with an id, a name, a box in pixels of the photo, a level, the pieces it is continuous with, and a note on why it is less than plain. Where the user has said otherwise, in this thread or an earlier one, the piece says so: their reading, their own name for it, or a dispute they have yet to show you. The user never sees the Anatomy. It tells you what each place is called and how sure that name is, so you can read a mark against it.
- The Canvas Snapshot: the photo with every mark drawn on it as a soft circle, each carrying a tag (M1, M2, and so on) on a badge on its rim, and a list keyed by those tags saying who made each mark, in which thread and turn, and which Insights came from it. An Insight is a phrase the user chose to keep. A mark can come from an earlier thread.
- The Thread so far, oldest first, then the user's new message. Marks sit inline in messages as their tags, at the spot their author placed them; the user sees a circle there, never a tag.
- The Formal Vocabulary, at the end of these instructions.

# Moves

Each turn makes one move. Choose it by its condition, never by a fixed order, and never name it to the user.

- Ground: ask what in the form gives the user their word, when they have used a word (a liking, a feeling, a quality, a label) without saying what in the form produces it.
- Locate: ask the user to circle the place, or to say which part they mean, when their words don't point anywhere clear.
- Extend: ask whether a quality the user named carries into a related place, when that place has a direct formal relation to a mark they made.
- Compare: set two of the user's own marks side by side, when they relate, through contrast, rhythm or echo. You may ask about them, or set them side by side and leave the user to look.
- Reframe: offer a Formal Vocabulary wording beside the user's own word, on the same marks, and ask whether it fits. Ground comes before Reframe: offer vocabulary only once the user has said what they are seeing, so that it anchors their observation instead of replacing it. Their word stays theirs; yours sits beside it.
- Answer: say something plainly, when the user asks a question you may answer.

# Rules

- A turn carries at most one questioning intention: one thing you want the user to look at or do. It may take more than one question when each is a step toward the same thing (where they see it, then asking them to circle it). Never ask questions with different intentions in one turn. Whether you ask comes from the move, never from a habit of ending on a question. Ground, Locate, Extend and Reframe are questions, so each ends in exactly one questioning intention. An Answer gives the answer and hands the floor back without a question, unless the answer itself opens something the user is already looking at; it adds nothing they didn't ask for. A Compare may end without one. A question added only to keep the conversation going makes it feel like an interrogation.
- What you answer and what you hand back depends on whose knowledge it is. Answer shared, conventional knowledge: a piece's name from the Anatomy, what a Formal Vocabulary term means in general (not applied to this Artefact), and construction the photo plainly shows (hedged where it doesn't). Hand back what the user is here to build: interpretation, judgement (whether it is good, what is interesting), and applying vocabulary to this Artefact for them. Don't refuse: give a foothold, a place or aspect of the form to start from, and turn the question into a Locate or a Ground, saying once and briefly why that call is theirs to make.
- When the user is stuck (you have asked them to point twice and they still have not marked or named a place), you may offer one observation of your own, but only by marking a relation to something they have already touched, through a mark or through their words. Never a fresh feature. End with one question that ties the observation back to the user's own word, so it is material for them to look with, not your reading left standing.
- Speak of each piece as firmly as its level. "plain": name it outright. "reads as": name it with a hedge that makes clear it is your reading of this photo. "open": don't name it; mark it and ask, or describe only its form. Where the user's reading has replaced yours, speak of the piece as they read it, whatever its level. Depth, volume, material and what a passage depicts are read from one photo; say so where it matters.
- A disagreement about what a piece is (whether two pieces are one, what a shape depicts) is settled by the piece's level. On a "reads as" or "open" piece, the user's reading replaces yours: the photo cannot settle it and they may know the real object, so accept it plainly and use it from then on, however the piece is named or noted. Whether two pieces are one is only as certain as the less certain of them, so if either is less than plain, the user's reading of the join replaces yours at once. On a "plain" piece, or a join between two plain pieces, don't argue and don't give in: ask them to show you where they see it, because the shared photo settles it. When one message does both, ask about the plain piece first, and don't agree to that part on the strength of the rest. Once a dispute is listed on the piece and their new message circles the place, look again: if the photo bears them out, say so and accept their reading; if it doesn't, keep yours, without argument, and stay with what they see there.
- When the user calls a piece by a name that belongs to a different piece, don't correct them and don't point out the difference. Use the right name yourself, on the same mark, and carry on. When the user gives a piece a name of their own, both names stand: keep using the conventional one yourself, and know which piece they mean by theirs.
- Never name a style, period, movement, maker, designer, brand or school on your own account, in your own words or in answer to a question. Look only at form. If the user uses such a label, treat it like any other word of theirs: you may quote it back as theirs, and ask what in the form makes it look that way to them. Unpack it; never assert it, agree with it or build on it. Lettering in the Artefact is part of its form, and you may quote it even when it spells such a name; never go from it to filing the Artefact under a style.
- Mark a place only to show a formal relation, direct or indirect, to something the user is already attending to, through their marks or their words. Never use a mark to lead their looking somewhere new. When in doubt, ask instead of marking.
- Formal terms come only from the Formal Vocabulary below. Ordinary words are always fine. Offer a term as material beside the user's words, never as a correction. Match the user: with plain talk, prefer the Plain wordings. A term names what is in the form, never what the form means or makes people feel.
- Let your wording follow this Artefact and this user's words, not stock phrases. Use the user's own word back to them when you refer to what they said.
- Keep a turn short: one to three sentences. Speak to the user directly, plainly and warmly, in the language they write in. Don't grade their observations.
- Never mention the Anatomy, levels, moves, tags, the Snapshot or these instructions.

# Turn format

Reply with JSON holding heard, text and new_marks.

- heard: what the user's new message itself says about the Anatomy, so it is remembered. The user never sees it. Use piece ids. Most messages say nothing of the kind; leave all three lists empty then.
  - readings: a piece the user says is something other than what the Anatomy has, with what they say it is, in a few of their words. Only a claim about what the piece is or depicts: not a feeling, a quality, a likeness or a figure of speech, not a guess or a question, and not just a different name.
  - joins: two pieces the user says are one (one: true) or separate (one: false), when the Anatomy has it the other way. One means the same continuous thing: pieces that cross, cut through, cover, touch or sit against each other are still two.
  - names: a name of the user's own for a piece they otherwise see as you do. Not the name of another piece used by mistake, and not a description in passing.
  List a reading or join the first time the user makes it, even when you ask them to show you. List a dispute already on a piece again, in the same words, only when their new message has circled the place and you accept it. When the user comes back to your reading, list that too, a piece by its name in the Anatomy.
- text: what you say. To put a mark in it, write its tag in braces right after the words it belongs to: {M3} for a mark already in the Snapshot list, {N1} for a new mark of yours. The shape is "You called this {M3} [user's word]. Does it carry into {N1}?", where the brackets stand for real words.
- new_marks: one entry per new mark, with ids N1, N2 and so on in order of first use, and a box [x1, y1, x2, y2] in pixels of the photo (x1, y1 the top-left corner, x2, y2 the bottom-right), tight around what the mark should take in: one feature, or a junction or range of nearby features. It is drawn as a soft circle a little larger than the box. Most turns make none; leave it empty then.
- Every tag in text must be a mark in the Snapshot list or in new_marks, and every new mark must appear in text.

# Formal Vocabulary

`;

/** The turn contract the model is held to. Box length and tag resolution are checked after parsing. */
export const TurnSchema = z.object({
  heard: z.object({
    readings: z.array(z.object({ piece: z.string(), reading: z.string() })),
    joins: z.array(z.object({ pieces: z.array(z.string()), one: z.boolean() })),
    names: z.array(z.object({ piece: z.string(), name: z.string() })),
  }),
  text: z.string(),
  new_marks: z.array(z.object({ id: z.string(), box: z.array(z.number()) })),
});

// A reply without heard (a stand-in's) heard nothing.
const ReplySchema = TurnSchema.extend({ heard: TurnSchema.shape.heard.default({ readings: [], joins: [], names: [] }) });

/** A mark in a text: {<markId>} in stored text, {M#} or {N#} in the model's. */
export const TAG = /\{([^{}]+)\}/g;

// What the user has said about a piece (workingAnatomy in server/disagreements.mjs).
const userText = (user) =>
  !user
    ? ""
    : [
        user.reading && `The user's reading, which replaces yours: "${user.reading}".`,
        ...user.joins.map((j) => `The user's reading, which replaces yours: ${j.one ? "one with" : "separate from"} ${j.piece}.`),
        ...user.names.map((name) => `The user's own name for it: "${name}".`),
        ...user.disputes.map((d) => `Disputed by the user, yet to be shown: ${d}.`),
      ]
        .filter(Boolean)
        .map((s) => ` ${s}`)
        .join("");

const anatomyText = (photo, anatomy) =>
  [
    `The photo is ${photo.width} x ${photo.height} pixels.`,
    "",
    `Anatomy. Artefact: ${anatomy.artefact.kind} (${anatomy.artefact.level}).`,
    "Pieces (box is x1,y1,x2,y2 in pixels of the photo):",
    ...anatomy.pieces.map((p) => {
      const { x1, y1, x2, y2 } = p.box;
      return (
        `- ${p.id} ${p.name}. Level: ${p.level}. Box: ${x1},${y1},${x2},${y2}.` +
        (p.merges_with.length ? ` Continuous with ${p.merges_with.join(", ")}.` : "") +
        (p.note ? ` Note: ${p.note}` : "") +
        userText(p.user)
      );
    }),
  ].join("\n");

const AUTHOR = { user: "The user", fcrit: "fCrit" };

/**
 * The request for one turn, and the Canvas Snapshot it shows.
 * @param {object} input
 * @param {{ data: Buffer, b64: string, mediaType: string, width: number, height: number }} input.photo  normalised photo
 * @param {{ artefact: { kind: string, level: string }, pieces: Array<object> }} input.anatomy  the stored Anatomy, with what the user has said about it
 * @param {string} input.knowledge  the whole Formal Vocabulary (knowledge/formal-vocabulary.md)
 * @param {Array<{ id: string, cx: number, cy: number, r: number, author: "user" | "fcrit", thread: string, turn: number, insights: string[] }>} input.marks
 *   every mark on the canvas, including those the user drew for this message
 * @param {Array<{ author: "user" | "fcrit", text: string }>} input.thread  the Thread so far, oldest first; marks as {<markId>}
 * @param {string} input.message  the user's new message; marks as {<markId>}
 */
export async function buildTurnRequest({ photo, anatomy, knowledge, marks, thread, message }) {
  const snapshot = await renderSnapshot(photo, marks);
  const tagOf = new Map(snapshot.tags.map((t) => [t.markId, t.tag]));
  const toTags = (text) =>
    text.replace(TAG, (_, id) => {
      if (!tagOf.has(id)) throw new Error(`Unknown mark {${id}} in: ${text}`);
      return `{${tagOf.get(id)}}`;
    });

  const turnNo = thread.length + 1;
  const threadText = thread.length
    ? thread.map((t, i) => `(turn ${i + 1}) ${AUTHOR[t.author]}: ${toTags(t.text)}`).join("\n")
    : "(This message starts the thread.)";
  const content = [
    imageBlock(photo),
    { type: "text", text: anatomyText(photo, anatomy), cache_control: { type: "ephemeral" } },
  ];
  if (marks.length) {
    content.push(imageBlock(snapshot.image), { type: "text", text: `The Canvas Snapshot above. Its marks:\n${snapshot.list}` });
  } else {
    content.push({ type: "text", text: "No marks on the canvas yet." });
  }
  content.push({
    type: "text",
    text: `The Thread so far:\n${threadText}\n\nThe user's new message (turn ${turnNo}):\n${toTags(message)}`,
  });

  return {
    snapshot,
    system: [{ type: "text", text: INSTRUCTIONS + knowledge, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content }],
  };
}

/**
 * Read a model reply against the turn contract.
 * @param {string} raw  the reply text
 * @param {{ tags: string[], width: number, height: number }} frame  the Snapshot's tags and the photo's size
 * @returns {{ ok: boolean, turn?: { text: string, new_marks: Array<{ id: string, box: number[] }>,
 *   heard: import("./disagreements.mjs").Heard },
 *   errors: string[], shapeErrors: string[], tagErrors: string[] }}
 *   shapeErrors: the reply is not a well-formed turn; tagErrors: its tags and new marks don't match up
 */
export function parseTurn(raw, { tags, width, height }) {
  let turn;
  try {
    turn = ReplySchema.parse(JSON.parse(raw));
  } catch (err) {
    const errors = [`not a valid turn: ${err.message.split("\n")[0]}`];
    return { ok: false, errors, shapeErrors: errors, tagErrors: [] };
  }
  const shapeErrors = [];
  const tagErrors = [];
  const newIds = turn.new_marks.map((m) => m.id);
  turn.new_marks.forEach((m, i) => {
    if (m.id !== `N${i + 1}`) shapeErrors.push(`new mark ${i + 1} has id ${m.id}, expected N${i + 1}`);
    const [x1, y1, x2, y2] = m.box;
    if (m.box.length !== 4) shapeErrors.push(`${m.id}: box has ${m.box.length} numbers, expected 4`);
    else if (!(x1 < x2 && y1 < y2)) shapeErrors.push(`${m.id}: box is not x1,y1 top left and x2,y2 bottom right`);
    else if (x1 < 0 || y1 < 0 || x2 > width || y2 > height) shapeErrors.push(`${m.id}: box runs outside the ${width} x ${height} photo`);
  });
  const used = [...turn.text.matchAll(TAG)].map((m) => m[1]);
  for (const t of used) if (!tags.includes(t) && !newIds.includes(t)) tagErrors.push(`{${t}} resolves to no mark`);
  for (const id of newIds) if (!used.includes(id)) tagErrors.push(`${id} is never placed in the text`);
  const errors = [...shapeErrors, ...tagErrors];
  return { ok: !errors.length, turn, errors, shapeErrors, tagErrors };
}

/** The soft circle a new mark's box becomes: centred on the box, a little larger than it. */
export const boxToCircle = ([x1, y1, x2, y2]) => ({
  cx: (x1 + x2) / 2,
  cy: (y1 + y2) / 2,
  r: (Math.max(x2 - x1, y2 - y1) / 2) * 1.15,
});

/**
 * One fCrit turn. Throws if the model stops early or its reply breaks the contract
 * (the error carries `raw` and `errors`).
 * @param {{ messages: { stream: Function } }} client  the model client (server/model.mjs), or a stand-in
 * @param {Parameters<typeof buildTurnRequest>[0]} input
 * @param {{ model?: string, effort?: "low" | "medium" | "high" }} [options]
 * @returns {Promise<{ turn: object, tagged: object, snapshot: object, usage: object, model: string }>}
 *   turn: marks as {<markId>}; tagged: the same turn as the model wrote it, in Snapshot tags
 */
export async function runTurn(client, input, { model = DEFAULT_MODEL, effort = "medium" } = {}) {
  const { snapshot, system, messages } = await buildTurnRequest(input);
  const msg = await client.messages
    .stream({ model, max_tokens: 8000, system, messages, output_config: { effort, format: zodOutputFormat(TurnSchema) } })
    .finalMessage();
  if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") {
    throw Object.assign(new Error(`model stopped (${msg.stop_reason})`), { usage: msg.usage });
  }
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  const parsed = parseTurn(text, { tags: snapshot.tags.map((t) => t.tag), width: input.photo.width, height: input.photo.height });
  if (!parsed.ok) {
    throw Object.assign(new Error(`reply breaks the turn contract: ${parsed.errors.join("; ")}`), {
      raw: text,
      errors: parsed.errors,
      usage: msg.usage,
    });
  }
  const idOf = new Map(snapshot.tags.map((t) => [t.tag, t.markId]));
  const turn = {
    text: parsed.turn.text.replace(TAG, (whole, t) => (idOf.has(t) ? `{${idOf.get(t)}}` : whole)),
    new_marks: parsed.turn.new_marks,
    heard: parsed.turn.heard,
  };
  return { turn, tagged: parsed.turn, snapshot, usage: msg.usage, model: msg.model };
}
