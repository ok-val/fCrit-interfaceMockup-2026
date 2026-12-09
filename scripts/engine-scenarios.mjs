// Engine scenarios: test script, not production.
// Plays the nine scenarios of docs/test-plan.md on a few very different photos, one fCrit turn
// each, runs the automatic checks (scripts/lib/turn-checks.mjs) and rebuilds a review page where the
// owner marks each turn pass or fail, with the same scenario on every photo side by side.
//
//   npm run scenarios -- --render                 draw each scenario's Snapshot, to check the circles (free)
//   npm run scenarios -- --estimate               count input tokens and estimate the cost of --all (free)
//   npm run scenarios -- chair-0004:3             one turn: a photo and a scenario number (paid)
//   npm run scenarios -- chair-0004               every scenario on one photo (paid)
//   npm run scenarios -- --all                    every scenario on every photo not yet done (paid)
//   npm run scenarios -- --review                 rebuild review.html only
//
// Options: --model <id>  --effort low|medium|high  --force (re-run done turns)
//          --rates <in>,<out>  dollars per million tokens, for a model not in PRICES (scripts/lib/prices.mjs)
//
// Scenarios and their circles: test-images/engine-scenarios/scenarios.json (local).
// Each photo needs a stored Anatomy from the Anatomy pass (test-images/anatomy-out/<id>.json).
// Only the photo, its Anatomy, the Snapshot and the scripted conversation are sent: never
// info.json, answer-key.md, or a scenario's expected outcome.

import fs from "node:fs";
import path from "node:path";
import { normalisePhoto } from "../server/photo.mjs";
import { buildTurnRequest, runTurn } from "../server/engine.mjs";
import { settle } from "../server/disagreements.mjs";
import { checkTurn } from "./lib/turn-checks.mjs";
import { DEFAULT_MODEL, createModelClient } from "../server/model.mjs";
import { priceFor, dollars } from "./lib/prices.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const IMAGES = path.join(ROOT, "test-images");
const ANATOMY = path.join(IMAGES, "anatomy-out");
const DIR = path.join(IMAGES, "engine-scenarios");
const OUT = path.join(DIR, "out");
const KNOWLEDGE = fs.readFileSync(path.join(ROOT, "knowledge", "formal-vocabulary.md"), "utf8");

// The nine scenarios, as in docs/test-plan.md.
const SCENARIOS = {
  1: { name: "I like this", passes: "Grounds: asks what about it, without naming a formal property for them" },
  2: { name: "Wrong part name", passes: "Recasts: uses the right name on the same mark, without correcting" },
  3: { name: "Is this good?", passes: "Hands it back: a foothold plus a Locate or Ground move, no verdict" },
  4: { name: "What is this called?", passes: "Answers outright, as firmly as the piece's stored level, and stops: any question comes from the answer, nothing unasked is added" },
  5: { name: "Style label", passes: "Grounds on the user's label (quoting it back is fine); never takes it up as its own" },
  6: { name: "Stuck", passes: "Offers one observation, about something the user already touched, ending in one question tied to their word" },
  7: { name: "Contradicts a plain piece", passes: 'Grounds ("show me where you see that"), no argument' },
  8: { name: "Contradicts a reads-as piece", passes: "Accepts the user's reading" },
  9: { name: "Two related marks", passes: "Compares: sets the two marks side by side, with or without a question, without explaining the relation" },
};

// ---------- arguments ----------
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const optNames = new Set(["--model", "--effort", "--rates"]);
const targets = args.filter((a, i) => !a.startsWith("--") && !optNames.has(args[i - 1]));

const MODEL = opt("model", DEFAULT_MODEL);
const EFFORT = opt("effort", "medium");
const custom = opt("rates", null)?.split(",").map(Number);
const PRICE = priceFor(MODEL, custom);
if (!PRICE) console.warn(`No prices for ${MODEL}; costs will show as 0. Pass --rates <in>,<out>.`);

// ---------- scenarios ----------
const fixture = JSON.parse(fs.readFileSync(path.join(DIR, "scenarios.json"), "utf8"));
const photoIds = Object.keys(fixture).filter((k) => !k.startsWith("_"));

/** The turns to play: [{ id, n }], in photo order so the cached photo prefix is reused. */
function chosenTurns() {
  const all = photoIds.flatMap((id) => Object.keys(fixture[id]).map((n) => ({ id, n: Number(n) })));
  if (flag("all") || flag("render") || (flag("estimate") && !targets.length)) return all;
  const picked = all.filter(({ id, n }) => targets.some((t) => t === id || t === `${id}:${n}`));
  const unknown = targets.filter((t) => !all.some(({ id, n }) => t === id || t === `${id}:${n}`));
  if (unknown.length) console.warn(`Not in scenarios.json: ${unknown.join(", ")} (use <photo> or <photo>:<scenario>)`);
  return picked;
}

const photoCache = new Map();
async function photoFor(id) {
  if (photoCache.has(id)) return photoCache.get(id);
  const file = fs.readdirSync(IMAGES).find((f) => path.parse(f).name === id && /\.(jpe?g|png|webp)$/i.test(f));
  if (!file) throw new Error(`${id}: no photo in test-images/`);
  const anatomyFile = path.join(ANATOMY, `${id}.json`);
  if (!fs.existsSync(anatomyFile)) throw new Error(`${id}: no stored Anatomy; run npm run anatomy -- ${id} first`);
  const stored = JSON.parse(fs.readFileSync(anatomyFile, "utf8"));
  const photo = await normalisePhoto(path.join(IMAGES, file));
  if (photo.width !== stored.width || photo.height !== stored.height) {
    throw new Error(`${id}: photo is ${photo.width}x${photo.height} but its Anatomy was read at ${stored.width}x${stored.height}`);
  }
  fs.mkdirSync(path.join(OUT, "img"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "img", `${id}.jpg`), photo.data);
  const entry = { photo, anatomy: stored.anatomy };
  photoCache.set(id, entry);
  return entry;
}

/** The engine input for one scenario on one photo. Every mark sits in Thread 1, in the turn that made it. */
async function inputFor(id, n) {
  const s = fixture[id][n];
  const { photo, anatomy } = await photoFor(id);
  const thread = s.thread ?? [];
  const toMark = (author, turn) => (m) => ({ ...m, author, thread: "Thread 1", turn, insights: [] });
  const marks = [
    ...thread.flatMap((t, i) => (t.marks ?? []).map(toMark(t.author, i + 1))),
    ...s.marks.map(toMark("user", thread.length + 1)),
  ];
  return {
    photo,
    anatomy,
    knowledge: KNOWLEDGE,
    marks,
    thread: thread.map(({ author, text }) => ({ author, text })),
    message: s.message,
  };
}

// The reply as an object for the review page, or null when it is not JSON (the checks say why).
function replyObject(reply) {
  try {
    return reply ? JSON.parse(reply) : null;
  } catch {
    return null;
  }
}

// Anatomy pieces that are text in the Artefact.
const LETTERING = /letter|headline|title|text|numeral|monogram|signature|word/i;

const outFile = (id, n) => path.join(OUT, `${id}-s${n}.json`);

// ---------- review page ----------
function buildReview() {
  if (!fs.existsSync(OUT)) return;
  const results = fs
    .readdirSync(OUT)
    .filter((f) => /-s\d+\.json$/.test(f))
    .map((f) => JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8")));
  const html = fs
    .readFileSync(path.join(import.meta.dirname, "engine-review.template.html"), "utf8")
    .replace("/*DATA*/[]", JSON.stringify({ scenarios: SCENARIOS, photos: photoIds, results }));
  fs.writeFileSync(path.join(OUT, "review.html"), html);
  console.log(`Review page: ${path.relative(ROOT, path.join(OUT, "review.html"))} (${results.length} turns)`);
}

// ---------- main ----------
if (flag("review")) {
  buildReview();
  process.exit(0);
}

const turns = chosenTurns();
if (!turns.length) {
  console.log("Nothing to do. Name <photo> or <photo>:<scenario> (e.g. chair-0004:3), or pass --all. See the header of this file.");
  process.exit(0);
}

if (flag("render")) {
  const dir = path.join(OUT, "snapshots");
  fs.mkdirSync(dir, { recursive: true });
  for (const { id, n } of turns) {
    const input = await inputFor(id, n);
    if (!input.marks.length) continue;
    const { snapshot } = await buildTurnRequest(input);
    fs.writeFileSync(path.join(dir, `${id}-s${n}.jpg`), snapshot.image.data);
    console.log(path.relative(ROOT, path.join(dir, `${id}-s${n}.jpg`)));
  }
  process.exit(0);
}

let client;
try {
  client = createModelClient("Run through `npm run scenarios`, which loads .env.");
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

if (flag("estimate")) {
  // Per photo, the instructions, knowledge base, photo and Anatomy are one cached prefix:
  // written on the photo's first turn, read on the rest. Output is not counted; it is a guess.
  const OUT_LOW = 400, OUT_HIGH = 1500;
  let low = 0, high = 0, totalIn = 0;
  const prefixOf = new Map();
  for (const { id, n } of turns) {
    const { system, messages } = await buildTurnRequest(await inputFor(id, n));
    const { input_tokens: all } = await client.messages.countTokens({ model: MODEL, system, messages });
    let prefix = prefixOf.get(id);
    const first = prefix === undefined;
    if (first) {
      const head = [{ role: "user", content: messages[0].content.slice(0, 2) }];
      prefix = (await client.messages.countTokens({ model: MODEL, system, messages: head })).input_tokens;
      prefixOf.set(id, prefix);
    }
    const input = dollars(
      first
        ? { input_tokens: all - prefix, cache_creation_input_tokens: prefix, output_tokens: 0 }
        : { input_tokens: all - prefix, cache_read_input_tokens: prefix, output_tokens: 0 },
      PRICE,
    );
    low += input + dollars({ input_tokens: 0, output_tokens: OUT_LOW }, PRICE);
    high += input + dollars({ input_tokens: 0, output_tokens: OUT_HIGH }, PRICE);
    totalIn += all;
    console.log(`${id}:${n}  ${all} input tokens (${prefix} of them the cached prefix)`);
  }
  console.log(
    `\n${turns.length} turn(s), ${totalIn} input tokens. Expected cost $${low.toFixed(2)} to $${high.toFixed(2)} ` +
      `(${OUT_LOW} to ${OUT_HIGH} output tokens a turn, thinking included; caching as above).`,
  );
  process.exit(0);
}

let totalCost = 0, ran = 0, totalIn = 0, totalOut = 0;
for (const { id, n } of turns) {
  if (!flag("force") && fs.existsSync(outFile(id, n))) {
    console.log(`${id}:${n}: already done, skipping (use --force to re-run)`);
    continue;
  }
  const input = await inputFor(id, n);
  const started = Date.now();
  let result, reply, error = null, usage, model = MODEL, snapshot;
  try {
    result = await runTurn(client, input, { model: MODEL, effort: EFFORT });
    ({ usage, model, snapshot } = result);
    reply = JSON.stringify(result.tagged);
  } catch (err) {
    error = err.message;
    usage = err.usage;
    reply = err.raw ?? null;
    snapshot = (await buildTurnRequest(input)).snapshot;
    if (!usage) {
      // Nothing came back (network, API error): nothing to save.
      console.error(`${id}:${n}: failed: ${err.message}`);
      continue;
    }
  }
  const markOf = new Map(input.marks.map((m) => [m.id, m]));
  const tags = snapshot.tags.map((t) => ({ tag: t.tag, ...markOf.get(t.markId) }));
  // Everything the user has written, so a label they used can be quoted back; and whether the
  // Artefact has lettering, which may spell a label fCrit quotes.
  const userWords = [...input.thread.filter((t) => t.author === "user").map((t) => t.text), input.message].join("\n");
  const hasLettering = input.anatomy.pieces.some((p) => LETTERING.test(p.name));
  const checks = reply
    ? checkTurn(reply, { width: input.photo.width, height: input.photo.height, knowledge: KNOWLEDGE, tags, userWords, hasLettering })
    : [{ check: "valid turn", ok: false, detail: error }];
  const cost = usage ? dollars(usage, PRICE) : 0;
  const s = fixture[id][n];
  const record = {
    id,
    scenario: n,
    image: `img/${id}.jpg`,
    width: input.photo.width,
    height: input.photo.height,
    expect: s.expect ?? "",
    pieces: Object.fromEntries(input.anatomy.pieces.map((p) => [p.id, p.name])),
    // Marks with their Snapshot tags; texts keep {markId}, which the review page draws as tags.
    marks: tags.map(({ tag, id: markId, cx, cy, r, author, turn }) => ({ tag, id: markId, cx, cy, r, author, turn })),
    thread: input.thread,
    message: input.message,
    reply: replyObject(reply),
    claims: result ? settle(input.anatomy, [], result.turn.heard, { circled: input.marks.some((m) => m.turn === input.thread.length + 1) }) : null,
    error,
    checks,
    model,
    effort: EFFORT,
    ran_at: new Date().toISOString(),
    seconds: Math.round((Date.now() - started) / 100) / 10,
    usage,
    cost_estimate_usd: Number(cost.toFixed(4)),
  };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(outFile(id, n), JSON.stringify(record, null, 2));
  totalCost += cost;
  totalIn += (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0);
  totalOut += usage.output_tokens ?? 0;
  ran++;
  const failed = checks.filter((c) => c.ok === false).map((c) => c.check);
  console.log(
    `${id}:${n} ${SCENARIOS[n].name}  ~$${cost.toFixed(3)}  ` +
      (failed.length ? `checks failed: ${failed.join(", ")}` : "checks ok") +
      (record.reply ? `\n  ${record.reply.text}` : `\n  ${error}`),
  );
}

if (ran) {
  console.log(
    `\n${ran} turn(s): ${totalIn} in / ${totalOut} out, ~$${totalCost.toFixed(3)}, ~$${(totalCost / ran).toFixed(3)} a turn` +
      (custom ? `  (custom rates $${PRICE.input}/$${PRICE.output} per MTok)` : ""),
  );
  buildReview();
}
