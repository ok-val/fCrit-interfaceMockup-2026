// Upload a photo as a new Artefact (POST), or open one (GET: the most recently used, or ?thread=<id>) (lib/api.mjs).
import { handleUpload, handleOpen } from "../lib/http.mjs";

export const POST = handleUpload;
export const GET = handleOpen;
