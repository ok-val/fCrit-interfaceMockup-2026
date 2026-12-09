// Render a Canvas Snapshot to look at by eye. Free: no model call.
//
//   npm run snapshot -- <photo> <marks.json> [out.jpg]
//
// marks.json is an array of { id, cx, cy, r, author, thread, turn, insights },
// circles in pixels of the normalised photo (long edge 1024 px).
// Writes the image (default: next to marks.json, same name, .jpg) and prints the text list.

import fs from "node:fs";
import path from "node:path";
import { normalisePhoto } from "../server/photo.mjs";
import { renderSnapshot } from "../server/snapshot.mjs";

const [photoFile, marksFile, outArg] = process.argv.slice(2);
if (!photoFile || !marksFile) {
  console.log("Usage: npm run snapshot -- <photo> <marks.json> [out.jpg]");
  process.exit(1);
}
const out = outArg ?? marksFile.replace(/\.json$/i, "") + ".jpg";

const photo = await normalisePhoto(photoFile);
const marks = JSON.parse(fs.readFileSync(marksFile, "utf8"));
const snapshot = await renderSnapshot(photo, marks);
fs.writeFileSync(out, snapshot.image.data);
console.log(`${path.relative(process.cwd(), out)} (${photo.width} x ${photo.height})\n\n${snapshot.list}`);
