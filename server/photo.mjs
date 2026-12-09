// Photo normalising, shared by the Anatomy pass and the engine.
// Any image format in (detected from the bytes, not the file name), JPEG out,
// long edge capped, so the format and the pixel frame of every box are known.

import sharp from "sharp";

// Stays under the API's own resize threshold, so box pixels match what the model saw.
export const LONG_EDGE = 1024;

// sharp's file cache keeps input files open, which locks them on Windows.
sharp.cache({ files: 0 });

/**
 * @param {Buffer | string} input  image bytes, or a path to an image file
 * @returns {Promise<{ data: Buffer, b64: string, mediaType: "image/jpeg", width: number, height: number }>}
 */
export async function normalisePhoto(input) {
  return toPhoto(
    sharp(input, { limitInputPixels: false })
      .rotate()
      .resize(LONG_EDGE, LONG_EDGE, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }),
  );
}

// The Artefact list's tiles show each photo this size, on its long edge.
const THUMBNAIL_EDGE = 160;

/**
 * A normalised photo's thumbnail for the Artefact list, at the photo's own proportions.
 * @param {Buffer} data  a normalised photo's JPEG bytes
 * @returns {Promise<Buffer>} JPEG bytes
 */
export async function makeThumbnail(data) {
  return (await toPhoto(sharp(data).resize(THUMBNAIL_EDGE, THUMBNAIL_EDGE, { fit: "inside" }))).data;
}

/**
 * Encode a sharp pipeline as a photo in the shape normalisePhoto returns.
 * `param {import("sharp").Sharp} pipeline
 * `returns {Promise<{ data: Buffer, b64: string, mediaType: "image/jpeg", width: number, height: number }>}
 */
export async function toPhoto(pipeline) {
  const { data, info } = await pipeline.jpeg({ quality: 88 }).toBuffer({ resolveWithObject: true });
  return { data, b64: data.toString("base64"), mediaType: JPEG, width: info.width, height: info.height };
}

const JPEG = "image/jpeg";

/**
 * JPEG bytes as a data URL, ready for an img's src.
 * @param {Buffer} data
 */
export const jpegDataUrl = (data) => `data:${JPEG};base64,${data.toString("base64")}`;
