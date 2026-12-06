// The recall test of ADR 0001: does the model find entries anywhere in the Formal Vocabulary
// when the whole of it is in the prompt, as well as it does with ideal retrieval?
// Pure logic only; the paid run is scripts/recall-test.mjs. Design: ticket 04's comments.

const ENTRY = /^\*\*([^*]+)\*\*:/;

/**
 * The Formal Vocabulary's entries in file order. Its opening, headings and section notes are
 * dropped, so every order of the entries reads alike (the opening names Parts 1 and 2, which a
 * rotated order no longer keeps).
 * @param {string} markdown  knowledge/formal-vocabulary.md
 * @returns {{ entries: Array<{ term: string, text: string }> }}
 */
export function parseVocabulary(markdown) {
  const entries = markdown
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => ENTRY.test(block))
    .map((block) => ({ term: block.match(ENTRY)[1].trim(), text: block }));
  return { entries };
}

export const POSITIONS = ["start", "middle", "end"];

/**
 * Three orders of the entries, each a rotation of the thirds: A = 1,2,3; B = 2,3,1; C = 3,1,2.
 * Every entry sits once in the first third (start), once in the middle and once at the end.
 * Inside a third, entries keep their file order.
 * @param {Array<{ term: string, text: string }>} entries
 * @returns {Array<{ name: string, entries: typeof entries, positionOf: Map<string, string> }>}
 */
export function threeOrders(entries) {
  const n = entries.length;
  const cuts = [0, Math.round(n / 3), Math.round((2 * n) / 3), n];
  const thirds = [0, 1, 2].map((t) => entries.slice(cuts[t], cuts[t + 1]));
  return ["A", "B", "C"].map((name, shift) => {
    const placed = [0, 1, 2].map((slot) => thirds[(slot + shift) % 3]);
    const positionOf = new Map();
    placed.forEach((third, slot) => third.forEach((e) => positionOf.set(e.term, POSITIONS[slot])));
    return { name, entries: placed.flat(), positionOf };
  });
}

/**
 * Ideal retrieval for the entry at index i: it plus two neighbours either side, in file order.
 * At the ends of the file, where one side is short, the nearest four are taken instead.
 */
export function baselineFor(entries, i, size = 5) {
  const from = Math.min(Math.max(0, i - Math.floor(size / 2)), entries.length - size);
  return entries.slice(from, from + size);
}

const norm = (s) => String(s ?? "").replace(/\*/g, "").replace(/[.\s]+$/, "").trim().toLowerCase();

/** Whether the model's reply names the target entry. */
export const isHit = (picked, target) => norm(picked) !== "" && norm(picked) === norm(target);

/** Points the in-prompt hit rate may fall below the baseline at any position (ADR 0001). */
export const MARGIN = 5;

/**
 * Hit rates in percent per condition, the verdict, and every miss with what was picked.
 * Passes if no position falls more than MARGIN points below the baseline; doing better is fine.
 * @param {Array<{ target: string, condition: "baseline" | "start" | "middle" | "end", picked: string }>} results
 */
export function summarise(results) {
  const rates = {};
  for (const condition of ["baseline", ...POSITIONS]) {
    const runs = results.filter((r) => r.condition === condition);
    const hits = runs.filter((r) => isHit(r.picked, r.target)).length;
    rates[condition] = runs.length ? Math.round((hits / runs.length) * 1000) / 10 : null;
  }
  const failing = POSITIONS.filter((p) => rates.baseline - rates[p] > MARGIN);
  const misses = results
    .filter((r) => !isHit(r.picked, r.target))
    .map(({ target, condition, picked }) => ({ target, condition, picked }));
  return { rates, passes: failing.length === 0, failing, misses };
}
