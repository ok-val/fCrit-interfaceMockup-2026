// The model client and prices, shared by every script that calls the model,
// so each one reports real costs.

import Anthropic from "@anthropic-ai/sdk";

export const DEFAULT_MODEL = "claude-opus-5-5";

// Dollars per million tokens, from the owner's pricing page check (2026-11-30).
// Output includes thinking tokens.
export const PRICES = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite5m: 5, cacheWrite1h: 8 },
};

/**
 * Prices for a model, or null if unknown.
 * @param {string} model
 * @param {[number, number] | null} [rates]  custom input,output dollars per million tokens, for a model not in PRICES
 */
export function priceFor(model, rates = null) {
  if (rates) {
    const [input, output] = rates;
    return { input, output, cacheRead: input * 0.05, cacheWrite5m: input * 1.25, cacheWrite1h: input * 2 };
  }
  return PRICES[model] ?? null;
}

/** Dollars for one response's usage at the given prices (0 if prices are unknown). */
export function dollars(usage, price) {
  if (!price) return 0;
  const w5 = usage.cache_creation?.ephemeral_5m_input_tokens ?? usage.cache_creation_input_tokens ?? 0;
  const w1 = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  return (
    (usage.input_tokens * price.input +
      (usage.cache_read_input_tokens ?? 0) * price.cacheRead +
      w5 * price.cacheWrite5m +
      w1 * price.cacheWrite1h +
      usage.output_tokens * price.output) /
    1e6
  );
}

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
