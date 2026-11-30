import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { normalisePhoto } from "./photo.mjs";

const solid = (width, height, background = "#c08040") =>
  sharp({ create: { width, height, channels: 3, background } });

test("a large PNG comes out as a JPEG with its long edge capped at 1024 px", async () => {
  const png = await solid(2000, 1000).png().toBuffer();

  const photo = await normalisePhoto(png);

  assert.equal(photo.mediaType, "image/jpeg");
  assert.equal((await sharp(photo.data).metadata()).format, "jpeg");
  assert.deepEqual([photo.width, photo.height], [1024, 512]);
  assert.equal(photo.b64, photo.data.toString("base64"));
});

test("the format is read from the bytes, not the file name", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "fcrit-photo-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const misnamed = path.join(dir, "photo.jpg");
  await fs.writeFile(misnamed, await solid(1200, 1600).webp().toBuffer());

  const photo = await normalisePhoto(misnamed);

  assert.equal((await sharp(photo.data).metadata()).format, "jpeg");
  assert.deepEqual([photo.width, photo.height], [768, 1024]);
});

test("a photo already under the cap keeps its size", async () => {
  const photo = await normalisePhoto(await solid(378, 503).png().toBuffer());

  assert.deepEqual([photo.width, photo.height], [378, 503]);
});
