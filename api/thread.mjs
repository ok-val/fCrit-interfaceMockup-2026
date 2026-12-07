// Start another Thread on an Artefact (POST), or keep where a Thread's bubble was dragged to (PUT) (lib/api.mjs).
import { handleMove, handleStart } from "../lib/http.mjs";

export const POST = handleStart;
export const PUT = handleMove;
