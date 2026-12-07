// Upload a photo as a new Artefact (POST), or open one (GET: the most recently used, or ?thread=<id>) (server/api.mjs).
import { handleUpload, handleOpen } from "../server/http.mjs";

export const POST = handleUpload;
export const GET = handleOpen;
