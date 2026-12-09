// The model client, shared by the functions and by every script that calls the model.
// Prices are in scripts/lib/prices.mjs.

import Anthropic from "@anthropic-ai/sdk";

export const DEFAULT_MODEL = "claude-opus-5-5";

/**
 * The model client. Throws if ANTHROPIC_API_KEY is not set.
 * @param {string} [hint]  how to load the key, added to the error
 */
export function createModelClient(hint = "") {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(`ANTHROPIC_API_KEY is not set.${hint ? ` ${hint}` : ""}`);
  }
  return new Anthropic();
}

/** A content block that sends a normalised photo to the model. */
export const imageBlock = (photo) => ({
  type: "image",
  source: { type: "base64", media_type: photo.mediaType, data: photo.b64 },
});
