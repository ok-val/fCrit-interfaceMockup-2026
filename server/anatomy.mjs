// The Anatomy pass: one model call per photo, at upload. Shared by the production upload
// endpoint (server/api.mjs) and the test script (scripts/anatomy-pass.mjs), so both use the
// same instructions and schema. Rules, no sample dialogue (ADR 0004).

import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { imageBlock, DEFAULT_MODEL } from "./model.mjs";

export const ANATOMY_INSTRUCTIONS = `You read the Anatomy of an Artefact from a single photograph.

The Artefact is the one made thing the photo is of: a piece of furniture, a sculpture, a mockup, a poster, a painting, or any other made form. Its Anatomy is its nameable pieces: the skeleton a designer would point at and name. Naming is not judging: you give no opinion about the form, and you never name a style, period, movement, designer, brand or product.

The photo is one viewpoint. Depth, material and anything hidden are read, not seen. Say how firm each reading is with one of three levels:
- "plain": the photo shows it unmistakably and any designer would give it the same name.
- "reads as": an inference. The piece is partly hidden, continuous with another piece, or its depth or material is read from this one view.
- "open": genuinely ambiguous. More than one reading is reasonable, so the name is only a working label.

Rules:
- Name pieces of the Artefact only, not the background, floor, props or shadows.
- Use the ordinary names a maker would use for this kind of thing. Prefer a plain name over a specialist one when both are accurate.
- Name only pieces that are at least partly visible. Do not add pieces the kind of thing usually has but this photo does not show.
- Name pieces at the size a person would point at in conversation. Leave out fasteners and small hardware unless they are prominent.
- A run of identical repeated pieces may be one entry with a plural name and one box around the whole run.
- Where two named pieces are one continuous member, with no visible joint, name each part of it separately, list each in the other's merges_with, and level them "reads as" or "open" unless the continuity is unmistakable.
- In note, give at most one short sentence on what makes the reading less than plain. Leave note empty for plain pieces.
- First name what kind of thing the Artefact is, with its own level. For abstract work the kind may be plain ("painting") while what it depicts is open; name only the kind here and put depicted subjects in pieces.

Boxes: for each piece give a tight box around its visible extent, in pixel coordinates of the image as given, origin at the top left: x1,y1 is the top-left corner, x2,y2 the bottom-right. The image size is stated with the photo. Ids are P1, P2, and so on, in the order you list them.`;

const Level = z.enum(["plain", "reads as", "open"]);
export const AnatomySchema = z.object({
  artefact: z.object({ kind: z.string(), level: Level }),
  pieces: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      level: Level,
      box: z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number() }),
      merges_with: z.array(z.string()),
      note: z.string(),
    }),
  ),
});

/** The request messages for one photo. */
export const anatomyMessages = (photo) => [
  {
    role: "user",
    content: [
      imageBlock(photo),
      { type: "text", text: `Image size: ${photo.width} x ${photo.height} pixels. Read the Anatomy of the Artefact in this photo.` },
    ],
  },
];

/**
 * Read a photo's Anatomy. Throws if the model stops early or the reply is not an Anatomy
 * (the error carries `usage` when there is one).
 * @param {{ messages: { stream: Function } }} client  the model client (server/model.mjs), or a stand-in
 * @param {{ b64: string, mediaType: string, width: number, height: number }} photo  a normalised photo
 * @param {{ model?: string, effort?: "low" | "medium" | "high" }} [options]
 * @returns {Promise<{ anatomy: z.infer<typeof AnatomySchema>, usage: object, model: string }>}  the Anatomy as the model gave it
 */
export async function readAnatomy(client, photo, { model = DEFAULT_MODEL, effort = "medium" } = {}) {
  const msg = await client.messages
    .stream({
      model,
      max_tokens: 16000,
      system: ANATOMY_INSTRUCTIONS,
      messages: anatomyMessages(photo),
      output_config: { effort, format: zodOutputFormat(AnatomySchema) },
    })
    .finalMessage();
  if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") {
    throw Object.assign(new Error(`model stopped (${msg.stop_reason})`), { usage: msg.usage });
  }
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  let anatomy;
  try {
    anatomy = AnatomySchema.parse(JSON.parse(text));
  } catch (err) {
    throw Object.assign(new Error(`reply is not an Anatomy: ${err.message.split("\n")[0]}`), { raw: text, usage: msg.usage });
  }
  return { anatomy, usage: msg.usage, model: msg.model };
}
