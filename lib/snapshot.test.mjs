import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { normalisePhoto } from "./photo.mjs";
import { renderSnapshot } from "./snapshot.mjs";

const photoOf = async (width, height) =>
  normalisePhoto(await sharp({ create: { width, height, channels: 3, background: "#b0a090" } }).png().toBuffer());

const mark = (id, cx, cy, r, extra = {}) => ({
  id, cx, cy, r, author: "user", thread: "Thread 1", turn: 1, insights: [], ...extra,
});

test("each mark gets a tag in order, and the text list carries its author, thread, turn and insights", async () => {
  const photo = await photoOf(800, 600);
  const marks = [
    mark("a", 200, 200, 60, { author: "user", thread: "Thread 1", turn: 2, insights: ["noodle-y", "held breath"] }),
    mark("b", 500, 300, 80, { author: "fcrit", thread: "Thread 2", turn: 5 }),
  ];

  const snapshot = await renderSnapshot(photo, marks);

  assert.deepEqual(snapshot.tags.map((t) => [t.tag, t.markId]), [["M1", "a"], ["M2", "b"]]);
  assert.equal(
    snapshot.list,
    [
      'M1: made by the user in Thread 1, turn 2. Insights: "noodle-y", "held breath".',
      "M2: made by fCrit in Thread 2, turn 5. No insights.",
    ].join("\n"),
  );
});

const pixel = async (jpeg, x, y) => {
  const { data, info } = await sharp(jpeg).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
};
const differs = (a, b) => a.some((v, i) => Math.abs(v - b[i]) > 30);

test("the image is a JPEG of the photo's size with each circle drawn on it", async () => {
  const photo = await photoOf(800, 600);
  const background = await pixel(photo.data, 10, 10);

  const { image } = await renderSnapshot(photo, [mark("a", 300, 300, 100)]);

  assert.equal(image.mediaType, "image/jpeg");
  assert.equal((await sharp(image.data).metadata()).format, "jpeg");
  assert.deepEqual([image.width, image.height], [800, 600]);
  assert.equal(image.b64, image.data.toString("base64"));
  assert.ok(differs(await pixel(image.data, 300, 400), background), "the rim below the centre is drawn");
  assert.ok(!differs(await pixel(image.data, 700, 550), background), "far from the circle the photo is untouched");
});

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const centre = (m) => ({ x: m.cx, y: m.cy });

test("each badge sits on its own rim, clear of every other circle's line and every other badge, inside the photo", async () => {
  const photo = await photoOf(800, 600);
  const marks = [
    mark("a", 300, 300, 100),
    mark("b", 400, 220, 80), // covers a's top-right rim
    mark("c", 330, 330, 60), // inside a, near its centre
    mark("d", 780, 15, 60), // in the top-right corner, partly off the photo
  ];

  const { tags } = await renderSnapshot(photo, marks);

  tags.forEach(({ tag, badge }, i) => {
    const own = marks[i];
    assert.ok(Math.abs(dist(badge, centre(own)) - own.r) < 1, `${tag} is on its own rim`);
    marks.forEach((other, j) => {
      if (j === i) return;
      assert.ok(Math.abs(dist(badge, centre(other)) - other.r) > badge.r, `${tag} is clear of M${j + 1}'s line`);
    });
    tags.forEach((t, j) => {
      if (j !== i) assert.ok(dist(badge, t.badge) > badge.r + t.badge.r, `${tag} does not touch ${t.tag}`);
    });
    assert.ok(badge.x - badge.r >= 0 && badge.x + badge.r <= 800, `${tag} is inside the photo across`);
    assert.ok(badge.y - badge.r >= 0 && badge.y + badge.r <= 600, `${tag} is inside the photo down`);
  });
});
