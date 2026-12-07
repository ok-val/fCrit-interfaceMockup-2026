// Anatomy disagreements: what the user says a piece of the Anatomy is, whether two pieces are one,
// and their own names for pieces. fCrit's stored Anatomy is never edited. What the user said is
// kept beside it as claims, and laid over it when the engine needs the Anatomy.
// Which claims replace fCrit's reading is decided here, by level (GLOSSARY, Anatomy).

/**
 * What fCrit heard the user say in one message (the turn contract's `heard`, server/engine.mjs).
 * @typedef {{ readings: Array<{ piece: string, reading: string }>,
 *   joins: Array<{ pieces: string[], one: boolean }>,
 *   names: Array<{ piece: string, name: string }> }} Heard
 *
 * One thing the user said about the Anatomy, as it is saved. Claims are kept oldest first, and a
 * newer one replaces an older one about the same thing.
 * @typedef {{ kind: "reading" | "join" | "name", pieces: string[], words: string | null, one: boolean | null,
 *   settled: boolean }} Claim
 *   pieces: one id, or two for a join; words: the reading or name; one: for a join, whether the
 *   pieces are one; settled: false for a dispute about plain pieces that the user has yet to show
 */

const tidy = (words) => words.replace(/\s+/g, " ").trim();
const bare = (words) => words.toLowerCase().replace(/^(the|an?) /, "");
const same = (a, b) => bare(a) === bare(b);
const about = (a, b) => a.kind === b.kind && a.pieces.length === b.pieces.length && a.pieces.every((id) => b.pieces.includes(id));
// Two claims about the same thing that say the same of it.
const says = (a, b) => a.one === b.one && same(a.words ?? "", b.words ?? "");

/**
 * The claims to save from what fCrit heard in one message. A reading or join is settled at once
 * when any piece in it is less than plain. Where every piece is plain, it is saved as a dispute,
 * and settled only when fCrit hears it again in a later message where the user circles the place.
 * Coming back to what was agreed, or to fCrit's reading, needs no showing. What the Anatomy already
 * says, and anything about a piece it doesn't have, is left out.
 * @param {object} anatomy  fCrit's stored Anatomy
 * @param {Claim[]} claims  those already saved, oldest first
 * @param {Heard} heard
 * @param {{ circled: boolean }} message  whether the message has a circle of the user's in it
 * @returns {Claim[]}
 */
export function settle(anatomy, claims, heard, { circled }) {
  const pieceOf = new Map(anatomy.pieces.map((p) => [p.id, p]));
  const fresh = [];

  const hear = (claim, original) => {
    const last = [...claims, ...fresh].findLast((c) => about(c, claim));
    const lastSaved = claims.findLast((c) => about(c, claim));
    const agreed = [...claims, ...fresh].findLast((c) => about(c, claim) && c.settled);
    // fCrit's own reading is only worth saving when it takes back something the user said.
    if (last ? says(last, claim) && last.settled : original) return;
    const takesBack = original || Boolean(agreed && says(agreed, claim));
    // Saved as a dispute from an earlier message, so fCrit has asked; a circle in this one shows it.
    const shown = circled && Boolean(lastSaved) && !lastSaved.settled && says(lastSaved, claim);
    const settled = takesBack || shown || claim.pieces.some((id) => pieceOf.get(id).level !== "plain");
    if (settled || !last || !says(last, claim)) fresh.push({ ...claim, settled });
  };

  for (const { piece, reading } of heard.readings) {
    const words = tidy(reading);
    if (!pieceOf.has(piece) || !words) continue;
    hear({ kind: "reading", pieces: [piece], words, one: null }, same(words, pieceOf.get(piece).name));
  }
  for (const { pieces, one } of heard.joins) {
    const [a, b] = pieces;
    if (pieces.length !== 2 || a === b || !pieceOf.has(a) || !pieceOf.has(b)) continue;
    hear({ kind: "join", pieces, words: null, one }, one === pieceOf.get(a).merges_with.includes(b));
  }
  for (const { piece, name } of heard.names) {
    const words = tidy(name);
    const claim = { kind: "name", pieces: [piece], words, one: null, settled: true };
    const isPieceName = anatomy.pieces.some((p) => same(p.name, words)); // a conventional name is not their own
    const known = [...claims, ...fresh].some((c) => about(c, claim) && same(c.words, words));
    if (pieceOf.has(piece) && words && !isPieceName && !known) fresh.push(claim);
  }
  return fresh;
}

/**
 * The working Anatomy: fCrit's own with the user's claims laid over it. "Continuous with" links
 * follow the user's settled joins, both ways, and each piece the user spoke about gains `user`.
 * @param {object} anatomy  fCrit's stored Anatomy
 * @param {Claim[]} claims  oldest first
 * @returns {object}  the Anatomy, with user: { reading: string | null, joins: Array<{ piece: string, one: boolean }>,
 *   names: string[], disputes: string[] } on those pieces; disputes: what the user has yet to show
 */
export function workingAnatomy(anatomy, claims) {
  const pieces = anatomy.pieces.map((p) => {
    const mine = claims.filter((c) => c.pieces.includes(p.id));
    if (!mine.length) return p;
    const otherOf = (c) => c.pieces.find((id) => id !== p.id);
    // About each thing, the newest settled claim stands, and the newest of all if it is a dispute.
    const agreed = mine.filter((c) => c.settled && c === mine.findLast((o) => o.settled && about(o, c)));
    const disputes = mine.filter((c) => !c.settled && c === mine.findLast((o) => about(o, c)));
    // Only what differs from fCrit's own reading: the user may have come back to it.
    const joins = agreed
      .filter((c) => c.kind === "join" && c.one !== p.merges_with.includes(otherOf(c)))
      .map((c) => ({ piece: otherOf(c), one: c.one }));
    const unchanged = p.merges_with.filter((id) => !joins.some((j) => j.piece === id));
    return {
      ...p,
      merges_with: [...unchanged, ...joins.filter((j) => j.one).map((j) => j.piece)],
      user: {
        reading: agreed.find((c) => c.kind === "reading" && !same(c.words, p.name))?.words ?? null,
        joins,
        names: mine.filter((c) => c.kind === "name").map((c) => c.words),
        disputes: disputes.map((c) => (c.kind === "reading" ? `it is "${c.words}"` : `it is ${c.one ? "one with" : "separate from"} ${otherOf(c)}`)),
      },
    };
  });
  return { ...anatomy, pieces };
}
