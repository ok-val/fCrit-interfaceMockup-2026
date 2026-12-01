// Canvas Snapshot: what fCrit sees of the Insight Canvas on its turn.
// One image of the Artefact with every visible Artefact Mark drawn as a soft circle,
// each carrying its tag (M1, M2…) as a badge on its own rim, plus a text list keyed by those tags.
// Coordinates stay on the server; they are used only for drawing.

import sharp from "sharp";

const AUTHOR = { user: "the user", fcrit: "fCrit" };

const listLine = (tag, m) =>
  `${tag}: made by ${AUTHOR[m.author] ?? m.author} in ${m.thread}, turn ${m.turn}. ` +
  (m.insights.length ? `Insights: ${m.insights.map((w) => `"${w}"`).join(", ")}.` : "No insights.");

// Sizes scale with the photo, so a 1024 px photo gets a ~22 px tag.
const sizesFor = (photo) => {
  // Floor: a small photo still gets a tag the model can read.
  const unit = Math.max(Math.max(photo.width, photo.height) / 1024, 0.75);
  return { stroke: 3 * unit, halo: 7 * unit, badge: 17 * unit, font: 20 * unit };
};

// Badge placement: try points round the mark's own rim, starting top right, and take the
// first that stays inside the photo and clear of every other circle's line and every badge
// placed so far. If none is fully clear (a crowded photo), take the least-bad one.
const PREFERRED = -Math.PI / 4;
const STEPS = 72;
const CLEAR = 6; // px of daylight between a badge and any other line or badge

function placeBadges(photo, marks, r) {
  const placed = [];
  for (const m of marks) {
    let best = null;
    for (let k = 0; k < STEPS; k++) {
      // 0, +5°, -5°, +10°, -10°… from the preferred angle
      const turn = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * ((2 * Math.PI) / STEPS);
      const a = PREFERRED + turn;
      const b = { x: m.cx + m.r * Math.cos(a), y: m.cy + m.r * Math.sin(a), r };
      const bad = badness(b, m, photo, marks, placed);
      if (!best || bad < best.bad) best = { b, bad };
      if (bad === 0) break;
    }
    placed.push(best.b);
  }
  return placed;
}

// 0 when the badge is fully clear; otherwise how far into trouble it is, in pixels.
function badness(b, own, photo, marks, placed) {
  const over = (gap) => Math.max(0, -gap);
  let bad =
    over(b.x - b.r) + over(photo.width - b.x - b.r) + over(b.y - b.r) + over(photo.height - b.y - b.r);
  for (const m of marks) {
    if (m !== own) bad += over(Math.abs(Math.hypot(b.x - m.cx, b.y - m.cy) - m.r) - b.r - CLEAR);
  }
  for (const p of placed) bad += over(Math.hypot(b.x - p.x, b.y - p.y) - b.r - p.r - CLEAR);
  return bad;
}

const circleSvg = (m, s) =>
  `<circle cx="${m.cx}" cy="${m.cy}" r="${m.r}" fill="none" stroke="#ffffff" stroke-opacity="0.85" stroke-width="${s.halo}"/>` +
  `<circle cx="${m.cx}" cy="${m.cy}" r="${m.r}" fill="none" stroke="#ff2d78" stroke-width="${s.stroke}"/>`;

const badgeSvg = (tag, b, s) =>
  `<circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="#1a1a1a" stroke="#ffffff" stroke-width="${s.stroke}"/>` +
  `<text x="${b.x}" y="${b.y}" dy="0.35em" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" ` +
  `font-weight="bold" font-size="${s.font}" fill="#ffffff">${tag}</text>`;

/**
 * @param {{ data: Buffer, width: number, height: number }} photo  a normalised photo (lib/photo.mjs)
 * @param {Array<{ id: string, cx: number, cy: number, r: number, author: "user" | "fcrit", thread: string, turn: number, insights: string[] }>} marks
 *   circles in pixels of the normalised photo
 * @returns {Promise<{ image: { data: Buffer, b64: string, mediaType: "image/jpeg", width: number, height: number },
 *   list: string, tags: Array<{ tag: string, markId: string, badge: { x: number, y: number, r: number } }> }>}
 */
export async function renderSnapshot(photo, marks) {
  const s = sizesFor(photo);
  const badges = placeBadges(photo, marks, s.badge);
  const tags = marks.map((m, i) => ({ tag: `M${i + 1}`, markId: m.id, badge: badges[i] }));
  const list = tags.map((t, i) => listLine(t.tag, marks[i])).join("\n");

  // All circles first, then all badges, so no circle is drawn over a badge.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${photo.width}" height="${photo.height}">` +
    marks.map((m) => circleSvg(m, s)).join("") +
    tags.map((t) => badgeSvg(t.tag, t.badge, s)).join("") +
    `</svg>`;
  const { data, info } = await sharp(photo.data)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 88 })
    .toBuffer({ resolveWithObject: true });
  const image = { data, b64: data.toString("base64"), mediaType: "image/jpeg", width: info.width, height: info.height };
  return { image, list, tags };
}
