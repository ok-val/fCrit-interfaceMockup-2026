// Start another Thread on an Artefact (POST), or keep where a Thread's bubble was dragged to (PUT) (server/api.mjs).
import { handleMove, handleStart } from "../server/http.mjs";

export const POST = handleStart;
export const PUT = handleMove;
