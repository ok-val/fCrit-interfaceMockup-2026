// Anatomy pass: test script, not production.
// For each photo: normalise it, ask the model for the Artefact's Anatomy
// (named pieces, a box for each, a level of plain / reads as / open),
// save the JSON and rebuild a review page that draws the boxes over the photos.
//
//   npm run anatomy -- --estimate chair-0001     count input tokens (free, no model call)
//   npm run anatomy -- chair-0001                run one photo (paid)
//   npm run anatomy -- chair-0001 chair-0002     run several
//   npm run anatomy -- --all                     run every photo not yet done
//   npm run anatomy -- --review                  rebuild review.html only
//
// Options: --model <id>  --effort low|medium|high  --force (re-run done photos)
//          --rates <in>,<out>  dollars per million tokens, for a model not in PRICES (scripts/lib/prices.mjs)
//
// The photos' info.json (names, designers, years) is never sent to the model:
// fCrit names forms, not products or designers.

import fs from "node:fs";
import path from "node:path";
import { normalisePhoto } from "../server/photo.mjs";
import { DEFAULT_MODEL, createModelClient } from "../server/model.mjs";
import { priceFor, dollars } from "./lib/prices.mjs";
import { ANATOMY_INSTRUCTIONS, anatomyMessages, readAnatomy } from "../server/anatomy.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const IMAGES = path.join(ROOT, "test-images");
const OUT = path.join(IMAGES, "anatomy-out");
const OUT_IMG = path.join(OUT, "img");

// ---------- arguments ----------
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

// ---------- helpers ----------
function listPhotos() {
  return fs
    .readdirSync(IMAGES)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .map((f) => ({ id: path.parse(f).name, file: path.join(IMAGES, f) }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

// Normalise, and keep the JPEG the model saw for the review page.
async function normaliseAndKeep(photo) {
  const img = await normalisePhoto(photo.file);
  fs.mkdirSync(OUT_IMG, { recursive: true });
  fs.writeFileSync(path.join(OUT_IMG, `${photo.id}.jpg`), img.data);
  return img;
}

// ---------- review page ----------
function buildReview() {
  if (!fs.existsSync(OUT)) return;
  const results = fs
    .readdirSync(OUT)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8")))
    .sort((a, b) => a.id.localeCompare(b.id));
  const html = fs
    .readFileSync(path.join(import.meta.dirname, "anatomy-review.template.html"), "utf8")
    .replace("/*DATA*/[]", JSON.stringify(results));
  fs.writeFileSync(path.join(OUT, "review.html"), html);
  console.log(`Review page: ${path.relative(ROOT, path.join(OUT, "review.html"))} (${results.length} photos)`);
}

// ---------- main ----------
if (flag("review")) {
  buildReview();
  process.exit(0);
}

const photos = listPhotos();
const chosen = flag("all") ? photos : photos.filter((p) => ids.includes(p.id));
const unknown = ids.filter((id) => !photos.some((p) => p.id === id));
if (unknown.length) console.warn(`Not found in test-images/: ${unknown.join(", ")}`);
if (!chosen.length) {
  console.log("Nothing to do. Name photos (e.g. chair-0001), or pass --all. See the header of this file.");
  process.exit(0);
}
let client;
try {
  client = createModelClient("Run through `npm run anatomy`, which loads .env.");
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
let totalIn = 0, totalOut = 0, totalCost = 0, ran = 0;

for (const photo of chosen) {
  const outFile = path.join(OUT, `${photo.id}.json`);
  if (!flag("estimate") && !flag("force") && fs.existsSync(outFile)) {
    console.log(`${photo.id}: already done, skipping (use --force to re-run)`);
    continue;
  }
  const img = await normaliseAndKeep(photo);

  if (flag("estimate")) {
    const count = await client.messages.countTokens({ model: MODEL, system: ANATOMY_INSTRUCTIONS, messages: anatomyMessages(img) });
    totalIn += count.input_tokens;
    console.log(`${photo.id}: ${img.width}x${img.height}, ${count.input_tokens} input tokens`);
    continue;
  }

  const started = Date.now();
  try {
    let read;
    try {
      read = await readAnatomy(client, img, { model: MODEL, effort: EFFORT });
    } catch (err) {
      console.error(`${photo.id}: ${err.message}, nothing saved`);
      continue;
    }
    const { anatomy, usage } = read;
    const cost = dollars(usage, PRICE);
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(
      outFile,
      JSON.stringify(
        {
          id: photo.id,
          image: `img/${photo.id}.jpg`,
          width: img.width,
          height: img.height,
          model: read.model,
          effort: EFFORT,
          ran_at: new Date().toISOString(),
          seconds: Math.round((Date.now() - started) / 100) / 10,
          usage,
          cost_estimate_usd: Number(cost.toFixed(4)),
          anatomy,
        },
        null,
        2,
      ),
    );
    totalIn += usage.input_tokens;
    totalOut += usage.output_tokens;
    totalCost += cost;
    ran++;
    const lv = (l) => anatomy.pieces.filter((p) => p.level === l).length;
    console.log(
      `${photo.id}: ${anatomy.artefact.kind} (${anatomy.artefact.level}), ${anatomy.pieces.length} pieces ` +
        `[plain ${lv("plain")}, reads as ${lv("reads as")}, open ${lv("open")}]  ` +
        `${usage.input_tokens} in / ${usage.output_tokens} out  ~$${cost.toFixed(3)}`,
    );
  } catch (err) {
    console.error(`${photo.id}: failed: ${err.message}`);
  }
}

if (flag("estimate")) {
  console.log(`Total ${totalIn} input tokens; output is not counted (expect roughly 1–3k per photo with thinking).`);
} else if (ran) {
  console.log(
    `\n${ran} photo(s): ${totalIn} in / ${totalOut} out, ~$${totalCost.toFixed(3)}` +
      (custom ? `  (custom rates $${PRICE.input}/$${PRICE.output} per MTok)` : ""),
  );
  buildReview();
}
