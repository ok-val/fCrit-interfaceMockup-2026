// Upload a photo: it is normalised and its Anatomy worked out (lib/api.mjs).
import { handleUpload } from "../lib/http.mjs";

export const POST = handleUpload;
