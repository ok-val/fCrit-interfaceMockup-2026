// Keep a highlighted phrase as an Insight (POST), or remove one (DELETE ?id=<id>) (server/api.mjs).
import { handleKeep, handleRemove } from "../server/http.mjs";

export const POST = handleKeep;
export const DELETE = handleRemove;
