// The engine scenario runner's automatic checks: the mechanical rules of a turn, so the
// owner's review time goes to judgement. Each check gives ok true (passes), false (fails)
// or null (cannot be checked here; the owner judges), with a detail line.

import { parseTurn } from "../../server/engine.mjs";

// A question is a run of text ending in one or more question marks. A turn carries one
// questioning intention, which may take more than one question; whether several share one
// intention is the owner's call (GLOSSARY, Move).
const questionsIn = (text) => (text.match(/\?+/g) ?? []).length;

const result = (check, ok, detail) => ({ check, ok, detail });

// How far outside a user's circle a new mark's box may sit and still count as near it:
// a tenth of the photo's long edge.
const NEAR = 0.1;

// Gap in pixels between a box and a circle's rim; 0 when they overlap.
function gap([x1, y1, x2, y2], c) {
  const dx = Math.max(x1 - c.cx, 0, c.cx - x2);
  const dy = Math.max(y1 - c.cy, 0, c.cy - y2);
  return Math.max(Math.hypot(dx, dy) - c.r, 0);
}

const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const tagsIn = (text) => [...text.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);

// Every new mark sits near a mark the user made, or shares a sentence with one.
function followsUser(turn, frame) {
  if (!turn.new_marks.length) return result("new marks follow the user", true, "no new marks");
  const userMarks = frame.tags.filter((t) => t.author === "user");
  if (!userMarks.length) {
    return result("new marks follow the user", null, "the user has no marks; the owner judges whether it relates to their words");
  }
  const reach = NEAR * Math.max(frame.width, frame.height);
  const userTags = new Set(userMarks.map((t) => t.tag));
  const astray = turn.new_marks.filter((m) => {
    const near = userMarks.some((c) => gap(m.box, c) <= reach);
    const related = sentences(turn.text).some((s) => {
      const tags = tagsIn(s);
      return tags.includes(m.id) && tags.some((t) => userTags.has(t));
    });
    return !near && !related;
  });
  return astray.length
    ? result("new marks follow the user", false, `${astray.map((m) => m.id).join(", ")}: not near or set beside any mark the user made`)
    : result("new marks follow the user", true, "each new mark is near or set beside a user's mark");
}

// Style labels: styles, periods, movements, schools and well-known makers. fCrit never names
// one (GLOSSARY, Style label). A list cannot hold every maker; the owner's review catches the rest.
export const STYLE_LABELS = [
  // furniture and design
  "Bauhaus", "mid-century", "mid-century modern", "midcentury", "Scandinavian", "Nordic", "Danish modern",
  "Art Deco", "Art Nouveau", "Arts and Crafts", "Shaker", "Biedermeier", "Victorian", "Georgian", "Edwardian",
  "Regency", "Chippendale", "Sheraton", "Hepplewhite", "Queen Anne", "Louis XV", "Louis XVI", "Empire style",
  "Baroque", "Rococo", "Gothic", "Neoclassical", "Colonial", "Memphis", "postmodern", "postmodernism",
  "modernist", "modernism", "Streamline Moderne", "Brutalist", "brutalism", "Space Age", "industrial style",
  "farmhouse", "Japandi", "Wabi-sabi", "Italian modern", "Swiss style", "International Style",
  "De Stijl", "Constructivist", "Constructivism", "Suprematist", "Suprematism", "Futurist", "Futurism",
  // art movements
  "Cubist", "Cubism", "Expressionist", "Expressionism", "Abstract Expressionist", "Impressionist",
  "Impressionism", "Post-Impressionist", "Fauvist", "Fauvism", "Surrealist", "Surrealism", "Dada", "Pop Art",
  "Op Art", "Minimalism", "Renaissance", "Mannerist", "Romanticism", "Realism", "Social Realism",
  "Neo-Expressionist", "Ashcan", "Vorticist",
  // makers
  "Eames", "Mies", "van der Rohe", "Breuer", "Aalto", "Jacobsen", "Wegner", "Juhl", "Saarinen", "Bertoia",
  "Le Corbusier", "Perriand", "Prouvé", "Rietveld", "Mackintosh", "Thonet", "Panton", "Starck", "Sottsass",
  "Ponti", "Castiglioni", "Malevich", "Kandinsky", "Rodchenko", "Lissitzky", "Picasso",
];

// Whole words only, case-insensitive; a space or hyphen in a label matches either, or none.
const phrasePattern = (label) => {
  const body = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s-]+/g, "[\\s-]?");
  return new RegExp(`(?<![\\p{L}-])${body}(?![\\p{L}-])`, "iu");
};
const STYLE_PATTERNS = STYLE_LABELS.map((label) => ({ label, re: phrasePattern(label) }));

// fCrit may quote the user's own label back to unpack it, and may quote lettering in the
// Artefact; it never applies a label on its own account (GLOSSARY, Style label). A label the
// user used passes. On an Artefact with lettering, any other label may be the lettering quoted,
// which the check cannot tell, so the owner judges. Otherwise it fails.
function noStyleLabels(text, userWords, hasLettering) {
  const found = STYLE_PATTERNS.filter(({ re }) => re.test(text));
  const theirs = found.filter(({ re }) => re.test(userWords)).map(({ label }) => label);
  const longest = (labels) => labels.filter((l) => !labels.some((o) => o !== l && o.toLowerCase().includes(l.toLowerCase())));
  // Report the longest form only ("mid-century modern", not also "mid-century").
  const quoted = longest(theirs);
  const own = longest(found.map(({ label }) => label).filter((l) => !theirs.some((t) => t.toLowerCase().includes(l.toLowerCase()))));
  const quotedNote = quoted.length ? `quotes the user's label: ${quoted.join(", ")}` : "";
  if (!own.length) return result("no style labels", true, quotedNote || "none found");
  const notes = (main) => [main, quotedNote].filter(Boolean).join("; ");
  return hasLettering
    ? result("no style labels", null, notes(`names ${own.join(", ")}; the owner judges whether it quotes the Artefact's lettering`))
    : result("no style labels", false, notes(`names ${own.join(", ")}`));
}

// Formal critique terms that are not in the knowledge base. Whether a turn "uses Formal
// Vocabulary" cannot be told mechanically from every ordinary word, so the check fails on these
// known outsiders and lists the knowledge-base terms it found, for the owner to see.
export const OUTSIDE_TERMS = [
  "golden ratio", "golden section", "golden mean", "rule of thirds", "gestalt", "focal point", "leading line",
  "leading lines", "visual hierarchy", "juxtaposition", "harmony", "white space", "whitespace",
  "chiaroscuro", "sfumato", "impasto", "contrapposto", "vanishing point", "anthropomorphic", "zoomorphic",
  "biomorphic", "ergonomic", "affordance", "dynamism", "monumental", "truth to materials", "form follows function",
  "visual rhythm", "positive space", "asymmetry",
];

/**
 * The terms the knowledge base offers: each entry's name and its Expert wordings, lower case.
 * Wordings with alternatives ("static / dynamic plane") are left out.
 * @param {string} markdown  knowledge/formal-vocabulary.md
 */
export function knowledgeTerms(markdown) {
  const terms = new Set();
  for (const [, name] of markdown.matchAll(/^\*\*([^*]+)\*\*:/gm)) {
    if (name !== "Plain" && name !== "Expert") terms.add(name.toLowerCase());
  }
  for (const [, wordings] of markdown.matchAll(/\*\*Expert:\*\*([^\n]*)/g)) {
    for (const [, w] of wordings.matchAll(/"([^"]+)"/g)) if (!w.includes("/")) terms.add(w.toLowerCase());
  }
  return [...terms];
}

function vocabularyInKnowledge(text, knowledge) {
  // An outside term the knowledge base itself uses anywhere is not outside.
  const outside = OUTSIDE_TERMS.filter((t) => phrasePattern(t).test(text) && !phrasePattern(t).test(knowledge));
  const used = knowledgeTerms(knowledge).filter((t) => phrasePattern(t).test(text));
  const shown = used.filter((t) => !used.some((o) => o !== t && o.includes(t)));
  const usedNote = shown.length ? `knowledge-base terms: ${shown.join(", ")}` : "no knowledge-base terms";
  return outside.length
    ? result("vocabulary in knowledge base", false, `not in the knowledge base: ${outside.join(", ")}; ${usedNote}`)
    : result("vocabulary in knowledge base", true, usedNote);
}

/**
 * @param {string} raw  the model's reply, as it came back
 * @param {{ width: number, height: number, knowledge: string,
 *   tags: Array<{ tag: string, author: "user" | "fcrit", cx: number, cy: number, r: number }>,
 *   userWords?: string, hasLettering?: boolean }} frame
 *   the photo's size, the knowledge base, the Canvas Snapshot's tags with their marks, everything
 *   the user has written in the Thread, and whether the Artefact's Anatomy has lettering
 * @returns {Array<{ check: string, ok: boolean | null, detail: string }>}
 */
export function checkTurn(raw, frame) {
  const parsed = parseTurn(raw, { tags: frame.tags.map((t) => t.tag), width: frame.width, height: frame.height });
  const results = [
    result("valid turn", !parsed.shapeErrors.length, parsed.shapeErrors.join("; ") || "valid"),
  ];
  if (!parsed.turn) {
    return [...results, ...["tags resolve", "one questioning intention", "new marks follow the user", "no style labels", "vocabulary in knowledge base"].map((c) => result(c, null, "not checked: not a valid turn"))];
  }
  const { text } = parsed.turn;
  const n = questionsIn(text);
  results.push(
    result("tags resolve", !parsed.tagErrors.length, parsed.tagErrors.join("; ") || "every tag resolves"),
    n <= 1
      ? result("one questioning intention", true, `${n} question${n === 1 ? "" : "s"}`)
      : result("one questioning intention", null, `${n} questions; the owner judges whether they share one intention`),
    followsUser(parsed.turn, frame),
    noStyleLabels(text, frame.userWords ?? "", frame.hasLettering ?? false),
    vocabularyInKnowledge(text, frame.knowledge),
  );
  return results;
}
