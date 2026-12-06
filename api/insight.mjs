// Keep a highlighted phrase as an Insight (POST), or remove one (DELETE ?id=<id>) (lib/api.mjs).
import { handleKeep, handleRemove } from "../lib/http.mjs";

export const POST = handleKeep;
export const DELETE = handleRemove;
