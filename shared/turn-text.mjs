// The text of a turn, or of a message still being written: words, with each Artefact Mark inline
// as {<markId>} at the spot its author put it. This is the one place in JS that reads that
// pattern, and that holds the rules for keeping a span of a turn as an Insight. The database
// repeats the rules as the last guard (save_turn, keep_insight, span_words in
// supabase/migrations), and turn-text.cases.mjs is run against both.
//
// Positions count characters as [...text] does, which is how Postgres counts them too.

const MARK = /\{([^{}]+)\}/g;

// White space as Postgres sees it: unlike JS, a non-breaking space is not.
const WHITE = /[\t-\r \u0085\u2000-\u2006\u2008-\u200a\u2028\u2029\u205f\u3000]/;
const WHITE_RUN = new RegExp(`${WHITE.source}+`, "g");

const NOT_IN_TURN = "That phrase is not in the turn.";
const INSIDE_A_MARK = "That phrase starts or ends inside a mark.";
/** The refusal for a span with no words in it, which the page passes over in silence. */
export const NO_WORDS = "Highlight some words to keep them.";
const ALREADY_KEPT = "Some of those words are already kept.";

/** The ids of the marks a text points at, in order, repeats included. */
export const markIds = (text) => [...text.matchAll(MARK)].map((m) => m[1]);

/**
 * The text with each mark written back under the name rename gives it; a mark rename gives
 * nothing for stays as it is.
 * @param {string} text
 * @param {(id: string) => string | undefined} rename
 */
export const renameMarks = (text, rename) =>
  text.replace(MARK, (whole, id) => {
    const name = rename(id);
    return name === undefined ? whole : `{${name}}`;
  });

/** Typed text with its braces as parentheses, so typing can never make a mark. */
export const typedText = (text) => text.replace(/\{/g, "(").replace(/\}/g, ")");

/**
 * The text cut into its words and marks, in order, each with the character it starts at.
 * @returns {Array<{ words: string, start: number } | { mark: string, start: number }>}
 */
export function pieces(text) {
  const found = [];
  let start = 0;
  for (const [i, piece] of text.split(MARK).entries()) {
    if (i % 2) {
      found.push({ mark: piece, start });
      start += [...piece].length + 2;
    } else if (piece) {
      found.push({ words: piece, start });
      start += [...piece].length;
    }
  }
  return found;
}

/**
 * What comes of highlighting a turn's text from start to end: the span to keep as an Insight,
 * without the white space at either end, and its phrase (its words, without the marks inside
 * it), or why it can't be kept. keep_insight refuses in the same words.
 * @param {string} text  the turn's text
 * @param {Array<{ start: number, end: number }>} kept  the Insights already kept in the turn
 * @returns {{ start: number, end: number, phrase: string } | { refused: string }}
 */
export function spanToKeep(text, start, end, kept) {
  const chars = [...text];
  if (start < 0 || end <= start || end > chars.length) return { refused: NOT_IN_TURN };
  const insideAMark = (edge) => /\{[^{}]*$/.test(chars.slice(0, edge).join("")) && /^[^{}]*\}/.test(chars.slice(edge).join(""));
  if (insideAMark(start) || insideAMark(end)) return { refused: INSIDE_A_MARK };
  while (start < end && WHITE.test(chars[start])) start++;
  while (start < end && WHITE.test(chars[end - 1])) end--;
  const phrase = chars.slice(start, end).join("").replace(MARK, " ").replace(WHITE_RUN, " ").replace(/^ +| +$/g, "");
  if (!phrase) return { refused: NO_WORDS };
  if (kept.some((k) => k.start < end && k.end > start)) return { refused: ALREADY_KEPT };
  return { start, end, phrase };
}
