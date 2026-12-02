// Upload a photo as a new Artefact (POST), or open the newest one (GET) (lib/api.mjs).
import { handleUpload, handleOpen } from "../lib/http.mjs";

export const POST = handleUpload;
export const GET = handleOpen;
