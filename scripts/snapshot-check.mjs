// Canvas Snapshot check: test script, not production.
// Can the model read the tags and circles? For each test photo, hand-placed circles
// (test-images/snapshot-check/marks.json) are drawn as a Canvas Snapshot; the model is given
// the Snapshot, its text list and the names of the Artefact's pieces, and asked which piece
// each tag sits on. Its answers are compared with where the circles actually are.
//
//   npm run snapshot-check -- --render      draw the Snapshots only, to check by eye (free)
//   npm run snapshot-check -- --estimate    count input tokens (free, no model call)
//   npm run snapshot-check -- --all         run every photo in marks.json (paid)
//   npm run snapshot-check -- chair-0004    run named photos (paid)
//
// Options: --model <id>  --effort low|medium|high
//          --rates <in>,<out>  dollars per million tokens, for a model not in PRICES (scripts/lib/prices.mjs)
//
// The model must pick each answer from the piece names, so a miss is a misreading, not a wording slip.
//
// Only the Snapshot image, its text list and the piece names are sent: never info.json,
// answer-key.md, or which piece a circle is meant to be on.

import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { normalisePhoto } from "../server/photo.mjs";
import { renderSnapshot } from "../server/snapshot.mjs";
import { DEFAULT_MODEL, createModelClient, imageBlock } from "../server/model.mjs";
import { priceFor, dollars } from "./lib/prices.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const IMAGES = path.join(ROOT, "test-images");
const DIR = path.join(IMAGES, "snapshot-check");
const OUT = path.join(DIR, "out");

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const optNames = new Set(["--model", "--effort", "--rates"]);
const ids = args.filter((a, i) => !a.startsWith("--") && !optNames.has(args[i - 1]));

const MODEL = opt("model", DEFAULT_MODEL);
const EFFORT = opt("effort", "medium");
const custom = opt("rates", null)?.split(",").map(Number);
const PRICE = priceFor(MODEL, custom);
if (!PRICE) console.warn(`No prices for ${MODEL}; costs will show as 0. Pass --rates <in>,<out>.`);

// ---------- the instructions (rules, no sample dialogue: ADR 0004) ----------
const SYSTEM = `You are shown a Canvas Snapshot: a photo of an Artefact with soft circles drawn on it. Each circle carries a short tag (M1, M2, and so on) in a dark badge on its own rim. A text list keyed by the same tags comes with the image.

You are also given the names of the Artefact's pieces. For each tag, say which one of those pieces the circle sits on: the piece the circle is drawn around, not one its line merely crosses. Left and right are as seen in the photo. Use a name exactly as given. Answer every tag in the list, once each.`;

// Per photo: each answer must be one of that photo's piece names.
const answersFor = (pieces) => z.object({ answers: z.array(z.object({ tag: z.string(), piece: z.enum(pieces) })) });

// ---------- helpers ----------
const fixture = JSON.parse(fs.readFileSync(path.join(DIR, "marks.json"), "utf8"));
const allIds = Object.keys(fixture).filter((k) => !k.startsWith("_"));
const unknown = ids.filter((id) => !allIds.includes(id));
if (unknown.length) console.warn(`Not in marks.json: ${unknown.join(", ")}`);
const photoIds = flag("all") || flag("render") ? allIds : allIds.filter((id) => ids.includes(id));
if (!photoIds.length) {
  console.log("Nothing to do. Name photos (e.g. chair-0004), or pass --all. See the header of this file.");
  process.exit(0);
}

async function snapshotFor(id) {
  const file = fs.readdirSync(IMAGES).find((f) => path.parse(f).name === id && /\.(jpe?g|png|webp)$/i.test(f));
  if (!file) throw new Error(`${id}: no photo in test-images/`);
  const photo = await normalisePhoto(path.join(IMAGES, file));
  // Plausible list entries; only the geometry and the tags matter for this check.
  const marks = fixture[id].marks.map((m, i) => ({
    id: `${id}-${i + 1}`,
    cx: m.cx,
    cy: m.cy,
    r: m.r,
    author: i % 3 === 2 ? "fcrit" : "user",
    thread: "Thread 1",
    turn: i + 1,
    insights: [],
  }));
  const snapshot = await renderSnapshot(photo, marks);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${id}.jpg`), snapshot.image.data);
  return snapshot;
}

function messagesFor(id, snapshot) {
  const pieces = [...fixture[id].pieces].sort(); // alphabetical: no hint from the order
  return [
    {
      role: "user",
      content: [
        imageBlock(snapshot.image),
        {
          type: "text",
          text:
            `Marks:\n${snapshot.list}\n\n` +
            `Pieces of the Artefact:\n${pieces.map((p) => `- ${p}`).join("\n")}\n\n` +
            `Which piece does each tag sit on?`,
        },
      ],
    },
  ];
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// ---------- main ----------
if (flag("render")) {
  for (const id of photoIds) {
    await snapshotFor(id);
    console.log(path.relative(ROOT, path.join(OUT, `${id}.jpg`)));
  }
  process.exit(0);
}

let client;
try {
  client = createModelClient("Run through `npm run snapshot-check`, which loads .env.");
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

let totalIn = 0, totalOut = 0, totalCost = 0, right = 0, asked = 0;
const failed = []; // photos with no answer at all: counted apart, never silently dropped
const results = [];

for (const id of photoIds) {
  const snapshot = await snapshotFor(id);
  const messages = messagesFor(id, snapshot);

  if (flag("estimate")) {
    const count = await client.messages.countTokens({ model: MODEL, system: SYSTEM, messages });
    totalIn += count.input_tokens;
    console.log(
      `${id}: ${snapshot.image.width}x${snapshot.image.height}, ${snapshot.tags.length} tags, ${count.input_tokens} input tokens`,
    );
    continue;
  }

  const Answers = answersFor(fixture[id].pieces);
  try {
    const msg = await client.messages
      .stream({
        model: MODEL,
        max_tokens: 8000,
        system: SYSTEM,
        messages,
        output_config: { effort: EFFORT, format: zodOutputFormat(Answers) },
      })
      .finalMessage();
    if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") {
      console.error(`${id}: stopped (${msg.stop_reason})`);
      failed.push(id);
      continue;
    }
    const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const { answers } = Answers.parse(JSON.parse(text));
    const cost = dollars(msg.usage, PRICE);
    totalIn += msg.usage.input_tokens;
    totalOut += msg.usage.output_tokens;
    totalCost += cost;

    const rows = snapshot.tags.map(({ tag }, i) => {
      const expected = fixture[id].marks[i].piece;
      const said = answers.find((a) => a.tag === tag)?.piece ?? "(no answer)";
      return { tag, expected, said, right: same(said, expected) };
    });
    const ok = rows.filter((r) => r.right).length;
    right += ok;
    asked += rows.length;
    results.push({ id, model: msg.model, effort: EFFORT, usage: msg.usage, cost_estimate_usd: Number(cost.toFixed(4)), rows });
    console.log(`\n${id}: ${ok}/${rows.length}  ~$${cost.toFixed(3)}`);
    for (const r of rows) console.log(`  ${r.right ? "ok  " : "MISS"} ${r.tag}: expected ${r.expected}, said ${r.said}`);
  } catch (err) {
    console.error(`${id}: failed: ${err.message}`);
    failed.push(id);
  }
}

if (flag("estimate")) {
  console.log(`Total ${totalIn} input tokens; output is not counted (expect a few hundred to ~1.5k per photo with thinking).`);
} else if (asked || failed.length) {
  fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ ran_at: new Date().toISOString(), results, failed }, null, 2));
  console.log(`\n${right}/${asked} tags read right. ${totalIn} in / ${totalOut} out, ~$${totalCost.toFixed(3)}`);
  if (failed.length) console.log(`No answer for: ${failed.join(", ")} (not in the count above)`);
  console.log(`Snapshots and results: ${path.relative(ROOT, OUT)}`);
}
