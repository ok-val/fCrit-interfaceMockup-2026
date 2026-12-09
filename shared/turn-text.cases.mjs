// One table of cases for the rules about a turn's text. shared/turn-text.test.mjs runs it against
// the module, and server/turn-text.db.test.mjs runs the same rows against the SQL that repeats
// those rules (save_turn, keep_insight, span_words), so the two copies cannot drift apart.
// Every expected value is written out by hand.

export const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

/** Which marks a text points at, in order, repeats included. */
export const MARK_CASES = [
  { text: `I like this {${A}} more than this {${B}}.`, marks: [A, B] },
  { text: "No marks here.", marks: [] },
  { text: `{${B}} then {${A}} and {${B}} again`, marks: [B, A, B] },
  { text: `empty {} braces, then {${A}}`, marks: [A] },
  { text: `🪑 {${A}}`, marks: [A] },
];

// "I like this " is characters 0 to 12, the mark's tag 12 to 50, " curve." 50 to 57.
const CURVE = `I like this {${A}} curve.`;

/**
 * A highlight from start to end in a turn that already has the Insights in kept, and what comes
 * of it: the span to keep, trimmed to its words, with its phrase, or why it is refused.
 */
export const SPAN_CASES = [
  { name: "the space before a word is trimmed", text: CURVE, kept: [], start: 1, end: 6, expect: { start: 2, end: 6, phrase: "like" } },
  { name: "a mark inside the span is left out of the phrase", text: CURVE, kept: [], start: 7, end: 56, expect: { start: 7, end: 56, phrase: "this curve" } },
  { name: "a whole turn", text: CURVE, kept: [], start: 0, end: 57, expect: { start: 0, end: 57, phrase: "I like this curve." } },
  { name: "only a space", text: CURVE, kept: [], start: 11, end: 12, expect: { refused: "Highlight some words to keep them." } },
  { name: "only a mark", text: CURVE, kept: [], start: 12, end: 50, expect: { refused: "Highlight some words to keep them." } },
  { name: "ends inside a mark", text: CURVE, kept: [], start: 7, end: 20, expect: { refused: "That phrase starts or ends inside a mark." } },
  { name: "starts inside a mark", text: CURVE, kept: [], start: 20, end: 56, expect: { refused: "That phrase starts or ends inside a mark." } },
  { name: "runs past the end of the turn", text: CURVE, kept: [], start: 40, end: 90, expect: { refused: "That phrase is not in the turn." } },
  { name: "ends where it starts", text: CURVE, kept: [], start: 5, end: 5, expect: { refused: "That phrase is not in the turn." } },
  { name: "starts before the turn", text: CURVE, kept: [], start: -1, end: 3, expect: { refused: "That phrase is not in the turn." } },
  { name: "overlaps a kept phrase", text: CURVE, kept: [{ start: 2, end: 6 }], start: 0, end: 6, expect: { refused: "Some of those words are already kept." } },
  { name: "sits beside a kept phrase", text: CURVE, kept: [{ start: 2, end: 6 }], start: 6, end: 11, expect: { start: 7, end: 11, phrase: "this" } },
  { name: "accents and emoji count as one character each", text: "café 🪑 chair", kept: [], start: 5, end: 12, expect: { start: 5, end: 12, phrase: "🪑 chair" } },
  { name: "tabs and line breaks become one space", text: "tab\there\nnow ", kept: [], start: 0, end: 13, expect: { start: 0, end: 12, phrase: "tab here now" } },
  { name: "a tab and a wide space at the ends are trimmed", text: "\tlean\u2003", kept: [], start: 0, end: 6, expect: { start: 1, end: 5, phrase: "lean" } },
  { name: "a space inside a kept phrase is no words, before it is an overlap", text: CURVE, kept: [{ start: 0, end: 6 }], start: 1, end: 2, expect: { refused: "Highlight some words to keep them." } },
  { name: "past the end of the turn comes before starting inside a mark", text: CURVE, kept: [], start: 20, end: 90, expect: { refused: "That phrase is not in the turn." } },
  { name: "empty braces count as a mark for a span's edges", text: "empty {} braces", kept: [], start: 0, end: 7, expect: { refused: "That phrase starts or ends inside a mark." } },
  // The database treats a non-breaking space as a letter, and the database wins (see
  // .scratch/fcrit-product/open-questions.md).
  { name: "a non-breaking space is kept as it is", text: "the\u00a0long curve\u00a0", kept: [], start: 0, end: 15, expect: { start: 0, end: 15, phrase: "the\u00a0long curve\u00a0" } },
];
