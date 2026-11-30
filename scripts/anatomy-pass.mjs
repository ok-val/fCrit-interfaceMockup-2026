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
//          --rates <in>,<out>  dollars per million tokens, for a model not in PRICES
//
// The photos' info.json (names, designers, years) is never sent to the model:
// fCrit names forms, not products or designers.

import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const IMAGES = path.join(ROOT, "test-images");
const OUT = path.join(IMAGES, "anatomy-out");
const OUT_IMG = path.join(OUT, "img");
const LONG_EDGE = 1024; // stays under the API's own resize threshold, so box pixels match what the model saw

// ---------- arguments ----------
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const optNames = new Set(["--model", "--effort", "--rates"]);
const ids = args.filter((a, i) => !a.startsWith("--") && !optNames.has(args[i - 1]));

const MODEL = opt("model", "claude-opus-5-5");
const EFFORT = opt("effort", "medium");
// Dollars per million tokens, from the owner's pricing page check (2026-11-30).
// Output includes thinking tokens.
const PRICES = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite5m: 5, cacheWrite1h: 8 },
};
const custom = opt("rates", null)?.split(",").map(Number);
const PRICE = custom
  ? { input: custom[0], output: custom[1], cacheRead: custom[0] * 0.05, cacheWrite5m: custom[0] * 1.25, cacheWrite1h: custom[0] * 2 }
  : PRICES[MODEL];
if (!PRICE) console.warn(`No prices for ${MODEL}; costs will show as 0. Pass --rates <in>,<out>.`);

// ---------- the instructions (rules, no sample dialogue: ADR 0004) ----------
const SYSTEM = `You read the Anatomy of an Artefact from a single photograph.

The Artefact is the one made thing the photo is of: a piece of furniture, a sculpture, a mockup, a poster, a painting, or any other made form. Its Anatomy is its nameable pieces: the skeleton a designer would point at and name. Naming is not judging: you give no opinion about the form, and you never name a style, period, movement, designer, brand or product.

The photo is one viewpoint. Depth, material and anything hidden are read, not seen. Say how firm each reading is with one of three levels:
- "plain": the photo shows it unmistakably and any designer would give it the same name.
- "reads as": an inference. The piece is partly hidden, continuous with another piece, or its depth or material is read from this one view.
- "open": genuinely ambiguous. More than one reading is reasonable, so the name is only a working label.

Rules:
- Name pieces of the Artefact only, not the background, floor, props or shadows.
- Use the ordinary names a maker would use for this kind of thing. Prefer a plain name over a specialist one when both are accurate.
- Name only pieces that are at least partly visible. Do not add pieces the kind of thing usually has but this photo does not show.
- Name pieces at the size a person would point at in conversation. Leave out fasteners and small hardware unless they are prominent.
- A run of identical repeated pieces may be one entry with a plural name and one box around the whole run.
- Where two named pieces are one continuous member, with no visible joint, name each part of it separately, list each in the other's merges_with, and level them "reads as" or "open" unless the continuity is unmistakable.
- In note, give at most one short sentence on what makes the reading less than plain. Leave note empty for plain pieces.
- First name what kind of thing the Artefact is, with its own level. For abstract work the kind may be plain ("painting") while what it depicts is open; name only the kind here and put depicted subjects in pieces.

Boxes: for each piece give a tight box around its visible extent, in pixel coordinates of the image as given, origin at the top left: x1,y1 is the top-left corner, x2,y2 the bottom-right. The image size is stated with the photo. Ids are P1, P2, and so on, in the order you list them.`;

const Level = z.enum(["plain", "reads as", "open"]);
const Anatomy = z.object({
  artefact: z.object({ kind: z.string(), level: Level }),
  pieces: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      level: Level,
      box: z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number() }),
      merges_with: z.array(z.string()),
      note: z.string(),
    }),
  ),
});

// ---------- helpers ----------
function listPhotos() {
  return fs
    .readdirSync(IMAGES)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .map((f) => ({ id: path.parse(f).name, file: path.join(IMAGES, f) }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

// Re-encode as JPEG with the long edge capped, so format and coordinate frame are known.
async function normalise(photo) {
  fs.mkdirSync(OUT_IMG, { recursive: true });
  const dest = path.join(OUT_IMG, `${photo.id}.jpg`);
  const { data, info } = await sharp(photo.file, { limitInputPixels: false })
    .rotate()
    .resize(LONG_EDGE, LONG_EDGE, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 88 })
    .toBuffer({ resolveWithObject: true });
  fs.writeFileSync(dest, data);
  return { b64: data.toString("base64"), width: info.width, height: info.height };
}

function messagesFor(img) {
  return [
    {
      role: "user",
      content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: img.b64 } },
        { type: "text", text: `Image size: ${img.width} x ${img.height} pixels. Read the Anatomy of the Artefact in this photo.` },
      ],
    },
  ];
}

const dollars = (u) => {
  if (!PRICE) return 0;
  const w5 = u.cache_creation?.ephemeral_5m_input_tokens ?? u.cache_creation_input_tokens ?? 0;
  const w1 = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  return (
    (u.input_tokens * PRICE.input +
      (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead +
      w5 * PRICE.cacheWrite5m +
      w1 * PRICE.cacheWrite1h +
      u.output_tokens * PRICE.output) /
    1e6
  );
};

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
if (!process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY is not set. Run through `npm run anatomy`, which loads .env.");
  process.exit(1);
}

const client = new Anthropic();
let totalIn = 0, totalOut = 0, totalCost = 0, ran = 0;

for (const photo of chosen) {
  const outFile = path.join(OUT, `${photo.id}.json`);
  if (!flag("estimate") && !flag("force") && fs.existsSync(outFile)) {
    console.log(`${photo.id}: already done, skipping (use --force to re-run)`);
    continue;
  }
  const img = await normalise(photo);

  if (flag("estimate")) {
    const count = await client.messages.countTokens({ model: MODEL, system: SYSTEM, messages: messagesFor(img) });
    totalIn += count.input_tokens;
    console.log(`${photo.id}: ${img.width}x${img.height}, ${count.input_tokens} input tokens`);
    continue;
  }

  const started = Date.now();
  try {
    const stream = client.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      messages: messagesFor(img),
      output_config: { effort: EFFORT, format: zodOutputFormat(Anatomy) },
    });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") {
      console.error(`${photo.id}: stopped (${msg.stop_reason}), nothing saved`);
      continue;
    }
    const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const anatomy = Anatomy.parse(JSON.parse(text));
    const cost = dollars(msg.usage);
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(
      outFile,
      JSON.stringify(
        {
          id: photo.id,
          image: `img/${photo.id}.jpg`,
          width: img.width,
          height: img.height,
          model: msg.model,
          effort: EFFORT,
          ran_at: new Date().toISOString(),
          seconds: Math.round((Date.now() - started) / 100) / 10,
          usage: msg.usage,
          cost_estimate_usd: Number(cost.toFixed(4)),
          anatomy,
        },
        null,
        2,
      ),
    );
    totalIn += msg.usage.input_tokens;
    totalOut += msg.usage.output_tokens;
    totalCost += cost;
    ran++;
    const lv = (l) => anatomy.pieces.filter((p) => p.level === l).length;
    console.log(
      `${photo.id}: ${anatomy.artefact.kind} (${anatomy.artefact.level}), ${anatomy.pieces.length} pieces ` +
        `[plain ${lv("plain")}, reads as ${lv("reads as")}, open ${lv("open")}]  ` +
        `${msg.usage.input_tokens} in / ${msg.usage.output_tokens} out  ~$${cost.toFixed(3)}`,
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
