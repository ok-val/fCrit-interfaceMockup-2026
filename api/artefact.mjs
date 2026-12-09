// Upload a photo as a new Artefact (POST), open one (GET: the most recently used, or ?thread=<id>),
// or rename one (PUT) (server/api.mjs).
import { handleUpload, handleOpen, handleRename } from "../server/http.mjs";

export const POST = handleUpload;
export const GET = handleOpen;
export const PUT = handleRename;
