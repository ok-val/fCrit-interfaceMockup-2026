// Recall test (ADR 0001): test script, not production.
// Does the model find Formal Vocabulary entries anywhere in the knowledge base when the whole
// of it is in the prompt, as well as with ideal retrieval? Design and the owner's approval:
// .scratch/fcrit-product/issues/04-recall-test-adr-0001.md.
//
// Each of the 90 entries has one probe (scripts/recall-probes.json): a designer's description of
// something seen in a form, without the entry's term. The model replies with the entry's term.
//   - In-prompt: the whole knowledge base in three orders (thirds rotated A = 1,2,3; B = 2,3,1;
//     C = 3,1,2), every probe against every order: 270 calls, one cached prefix per order.
//   - Baseline (ideal retrieval): the correct entry plus two neighbours either side: 90 calls.
// Passes if no position (start, middle, end) is more than 5 points below the baseline.
//
//   npm run recall -- --count       the knowledge base's real token count (free)
//   npm run recall -- --estimate    count input tokens and estimate the cost of --run (free)
//   npm run recall -- --run         every call not yet done (paid); results are kept as they come
//   npm run recall -- --report      rebuild the summary from the saved results
//
// Options: --model <id>  --effort low|medium|high  --concurrency <n> (default 4)
//          --rates <in>,<out>  dollars per million tokens, for a model not in PRICES (scripts/lib/prices.mjs)

import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { parseVocabulary, threeOrders, baselineFor, isHit, summarise, POSITIONS, MARGIN } from "./lib/recall.mjs";
import { DEFAULT_MODEL, createModelClient } from "../server/model.mjs";
import { priceFor, dollars } from "./lib/prices.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const KB_FILE = path.join(ROOT, "knowledge", "formal-vocabulary.md");
const PROBES_FILE = path.join(import.meta.dirname, "recall-probes.json");
const OUT = path.join(ROOT, "docs", "recall-test");
const RESULTS = path.join(OUT, "results.json");
const SUMMARY = path.join(OUT, "summary.md");

// ---------- arguments ----------
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const MODEL = opt("model", DEFAULT_MODEL);
const EFFORT = opt("effort", "medium");
const CONCURRENCY = Number(opt("concurrency", 4));
const custom = opt("rates", null)?.split(",").map(Number);
const PRICE = priceFor(MODEL, custom);
if (!PRICE) console.warn(`No prices for ${MODEL}; costs will show as 0. Pass --rates <in>,<out>.`);

// ---------- the test ----------
const KB = fs.readFileSync(KB_FILE, "utf8");
const { entries } = parseVocabulary(KB);
const probes = JSON.parse(fs.readFileSync(PROBES_FILE, "utf8"));
const missing = entries.filter((e) => !probes[e.term]).map((e) => e.term);
const extra = Object.keys(probes).filter((t) => !t.startsWith("_") && !entries.some((e) => e.term === t));
if (missing.length || extra.length) {
  console.error(`recall-probes.json does not match the knowledge base.\n  No probe: ${missing.join(", ") || "none"}\n  No entry: ${extra.join(", ") || "none"}`);
  process.exit(1);
}

const INSTRUCTIONS = `Below is a Formal Vocabulary: reference entries for describing the form of a made thing (a piece of furniture, a sculpture, a poster, a painting) seen in a single photo. Each entry begins with its term in bold.

The user describes something they see in a form. Reply with the term of the one entry that best names what they describe, written exactly as that entry's bold heading. Choose only from the entries below.

# Formal Vocabulary

`;

const ReplySchema = z.object({ term: z.string() });
// Only a whole order is cached: it is reused for 90 calls. A baseline prompt is used once.
const systemFor = (list, cache = true) => [
  { type: "text", text: INSTRUCTIONS + list.map((e) => e.text).join("\n\n"), ...(cache && { cache_control: { type: "ephemeral" } }) },
];
const messagesFor = (probe) => [{ role: "user", content: probe }];

// Every call, in order: each rotated order's 90 probes together (so its cached prefix is reused),
// then the baseline.
const orders = threeOrders(entries);
const calls = [
  ...orders.flatMap((o) =>
    entries.map((e) => ({ key: `${o.name}:${e.term}`, order: o.name, target: e.term, condition: o.positionOf.get(e.term), list: o.entries })),
  ),
  ...entries.map((e, i) => ({ key: `baseline:${e.term}`, order: "baseline", target: e.term, condition: "baseline", list: baselineFor(entries, i) })),
];

// ---------- helpers ----------
const loadResults = () => (fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, "utf8")) : {});
const saveResults = (results) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(RESULTS, JSON.stringify(results, null, 2));
};

/** Runs fn over items, n at a time. */
async function pool(items, n, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) await fn(items[next++]);
  }));
}

function writeSummary(results) {
  const rows = Object.values(results).filter((r) => !r.error);
  const s = summarise(rows);
  const count = (c) => rows.filter((r) => r.condition === c).length;
  const cost = Object.values(results).reduce((sum, r) => sum + (r.cost_usd ?? 0), 0);
  const lines = [
    "# Recall test (ADR 0001): results",
    "",
    `Generated by \`npm run recall -- --report\` from \`results.json\`. Model ${rows[0]?.model ?? MODEL}, effort ${rows[0]?.effort ?? EFFORT}. Cost $${cost.toFixed(3)}.`,
    "",
    "| Condition | Calls | Hit rate | Points below baseline |",
    "|---|---|---|---|",
    `| Baseline (correct entry + 4 neighbours) | ${count("baseline")} | ${s.rates.baseline}% | |`,
    ...POSITIONS.map((p) => `| In-prompt, ${p} | ${count(p)} | ${s.rates[p]}% | ${Math.round((s.rates.baseline - s.rates[p]) * 10) / 10} |`),
    "",
    `**${s.passes ? "Passes" : `Fails at: ${s.failing.join(", ")}`}** (no position may be more than ${MARGIN} points below the baseline).`,
    "",
    "## Misses",
    "",
    s.misses.length ? "| Target | Condition | Picked |\n|---|---|---|" : "None.",
    ...s.misses.map((m) => `| ${m.target} | ${m.condition} | ${m.picked} |`),
  ];
  const errors = Object.values(results).filter((r) => r.error);
  if (errors.length) lines.push("", "## Calls that failed (not counted)", "", ...errors.map((r) => `- ${r.key}: ${r.error}`));
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(SUMMARY, lines.join("\n") + "\n");
  return s;
}

// ---------- commands ----------
if (flag("report")) {
  const s = writeSummary(loadResults());
  console.log(s.rates, s.passes ? "passes" : `fails at ${s.failing.join(", ")}`, `\n${SUMMARY}`);
  process.exit(0);
}

let client;
try {
  client = createModelClient("Run through `npm run recall`, which loads .env.");
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

if (flag("count")) {
  const withKb = await client.messages.countTokens({ model: MODEL, messages: [{ role: "user", content: KB }] });
  const empty = await client.messages.countTokens({ model: MODEL, messages: [{ role: "user", content: "x" }] });
  console.log(`knowledge/formal-vocabulary.md: ${withKb.input_tokens - empty.input_tokens} tokens (${MODEL}), ${entries.length} entries`);
  process.exit(0);
}

if (flag("estimate")) {
  // Each order's system prompt is one cached prefix: written on its first call, read on the
  // rest. Baseline prompts are not cached, so all their input is paid in full.
  // Output is not counted; it is a guess, thinking included.
  const OUT_LOW = 50, OUT_HIGH = 400;
  const count = async (system, probe) => (await client.messages.countTokens({ model: MODEL, system, messages: messagesFor(probe) })).input_tokens;
  let input = 0, totalIn = 0;
  const probeTokens = new Map();
  const prefixOf = new Map();
  await pool(entries, 5, async (e) => {
    const base = await count(systemFor(baselineFor(entries, entries.indexOf(e)), false), probes[e.term]);
    const bare = await count(systemFor([]), probes[e.term]);
    const bareX = await count(systemFor([]), "x");
    probeTokens.set(e.term, bare - bareX);
    input += dollars({ input_tokens: base, output_tokens: 0 }, PRICE);
    totalIn += base;
  });
  for (const o of orders) prefixOf.set(o.name, await count(systemFor(o.entries), "x"));
  for (const o of orders) {
    const prefix = prefixOf.get(o.name);
    entries.forEach((e, i) => {
      const own = probeTokens.get(e.term) + 1;
      input += dollars(i === 0
        ? { input_tokens: own, cache_creation_input_tokens: prefix, output_tokens: 0 }
        : { input_tokens: own, cache_read_input_tokens: prefix, output_tokens: 0 }, PRICE);
      totalIn += prefix + own;
    });
    console.log(`order ${o.name}: ${prefix} tokens of cached prefix`);
  }
  const outLow = dollars({ input_tokens: 0, output_tokens: OUT_LOW * calls.length }, PRICE);
  const outHigh = dollars({ input_tokens: 0, output_tokens: OUT_HIGH * calls.length }, PRICE);
  console.log(
    `\n${calls.length} calls, ${totalIn} input tokens, input $${input.toFixed(2)}. ` +
      `Expected cost $${(input + outLow).toFixed(2)} to $${(input + outHigh).toFixed(2)} ` +
      `(${OUT_LOW} to ${OUT_HIGH} output tokens a call). With --concurrency above 1, a few calls of each order may write the cache instead of reading it.`,
  );
  process.exit(0);
}

if (flag("run")) {
  const results = loadResults();
  const todo = calls.filter((c) => !results[c.key] || results[c.key].error);
  console.log(`${todo.length} of ${calls.length} calls to run.`);
  let spent = 0, done = 0;
  const runOne = async (c) => {
    const started = Date.now();
    try {
      const msg = await client.messages
        .stream({
          model: MODEL,
          max_tokens: 4000,
          system: systemFor(c.list, c.condition !== "baseline"),
          messages: messagesFor(probes[c.target]),
          output_config: { effort: EFFORT, format: zodOutputFormat(ReplySchema) },
        })
        .finalMessage();
      const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
      let picked = null, error = null;
      try {
        picked = ReplySchema.parse(JSON.parse(text)).term;
      } catch {
        error = `unreadable reply (${msg.stop_reason}): ${text.slice(0, 200)}`;
      }
      const cost = dollars(msg.usage, PRICE);
      spent += cost;
      results[c.key] = {
        key: c.key, order: c.order, target: c.target, condition: c.condition, picked, error,
        hit: picked !== null && isHit(picked, c.target),
        model: msg.model, effort: EFFORT, usage: msg.usage, cost_usd: Number(cost.toFixed(5)),
        seconds: Math.round((Date.now() - started) / 100) / 10,
      };
    } catch (err) {
      results[c.key] = { key: c.key, order: c.order, target: c.target, condition: c.condition, picked: null, error: err.message };
    }
    saveResults(results);
    done++;
    const r = results[c.key];
    console.log(`${String(done).padStart(3)}/${todo.length} ${c.key}: ${r.error ? `ERROR ${r.error}` : r.hit ? "hit" : `miss (picked ${r.picked})`}  total ~$${spent.toFixed(3)}`);
  };
  // The first call of each order writes its cache alone; the rest of the order then reads it.
  for (const order of [...orders.map((o) => o.name), "baseline"]) {
    const mine = todo.filter((c) => c.order === order);
    if (!mine.length) continue;
    if (order !== "baseline") await runOne(mine.shift());
    await pool(mine, CONCURRENCY, runOne);
  }
  const s = writeSummary(results);
  console.log(`\nSpent ~$${spent.toFixed(3)}.`, s.rates, s.passes ? "PASSES" : `FAILS at ${s.failing.join(", ")}`, `\n${SUMMARY}`);
  process.exit(0);
}

console.log("Pass --count, --estimate, --run or --report. See the top of scripts/recall-test.mjs.");
