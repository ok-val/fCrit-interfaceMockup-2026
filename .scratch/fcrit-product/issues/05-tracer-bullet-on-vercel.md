# 05: Tracer bullet on Vercel

**What to build:** The first version the owner can use. In the existing interface, deployed on Vercel: upload a photo (it is normalised and its Anatomy worked out), draw a soft circle on the Artefact, drag it into a message, send it, and get fCrit's turn back with its words and any new circles shown inline and drawn on the Artefact. One Thread, no sign-in, nothing saved beyond the page. The turn goes through a Vercel function that calls the engine from 03 and turns each new-mark box into a soft circle a little larger than the box.

**Blocked by:** 03

**Status:** ready-for-agent

- [x] A photo of any common format and size can be uploaded; the Anatomy is worked out once and never shown as pre-cut parts.
- [x] A circle dragged into the message sits inline where it was dropped.
- [x] fCrit's turn appears with inline circles, and its new circles appear on the Artefact in fCrit's colour.
- [x] A reply with a tag that resolves to nothing, or malformed JSON, shows a visible error rather than failing silently.
- [x] The API key stays on the server.
- [ ] The owner can run a short conversation on the deployed site.

## Comments

**2026-12-02 (agent):** Built and checked locally; not deployed yet, because the Vercel CLI here isn't logged in. The last box (a short conversation on the deployed site) is the owner's.

- **Endpoints:** `lib/api.mjs` has `createArtefact` (normalise, Anatomy pass, `merges_with` made two-way) and `takeTurn` (checks the request and that the photo is the one upload returned, calls the engine, turns new-mark boxes into fCrit circles with `boxToCircle`, and answers a contract break with a 502 and its reasons). `lib/http.mjs` wraps them as Web Request/Response and makes the model client on the server. `api/artefact.mjs` and `api/turn.mjs` are the Vercel functions; `vercel.json` gives them 300 s and the knowledge base.
- **Tests:** `lib/api.test.mjs` has nine tests with a stand-in model, listed in `docs/test-plan.md` (Endpoints). All 31 tests pass.
- **Shared Anatomy pass:** the instructions and schema moved to `lib/anatomy.mjs`; `scripts/anatomy-pass.mjs` uses it and behaves as before.
- **Interface:** `conversation.js` replaces the mockup's freehand section.
  - Upload a photo. It is centred on the canvas, and its Anatomy is never shown.
  - The brush turns a freehand gesture into a soft circle.
  - Drag the circle (or an inline circle from an earlier turn) into the message, where it sits at the drop point. Enter sends.
  - fCrit's turn shows its circles inline and dashed teal on the Artefact; the user's are pink, as in the Snapshot.
  - A broken reply shows as a red error with its reasons, and the message goes back in the box.
  - Not shown in the ticket: hovering an inline circle lights up its circle on the Artefact. The mockup's sample thread, annotations and the mark colour picker are gone, because the glossary says colour shows who made the mark.
- **Checked by the agent in Chrome** with `npm run dev:stand-in` (a free stand-in model; nothing paid was run): upload, draw, drag into the middle of a sentence, send, fCrit's circle on the Artefact, dragging fCrit's inline circle into a new message, and the "resolves to no mark" error. No console errors. The built page holds no key.
- **Limits to know:**
  - iPhone HEIC photos work only from Safari, which converts them before upload. Chrome can't decode HEIC, and sharp's prebuilt binaries don't read it.
  - Photos over 4 MB are shrunk in the browser before upload (Vercel refuses bodies over 4.5 MB).
  - Circles drawn but never sent aren't shown to fCrit.
  - The tutorial still describes the old brush.

**To deploy (owner):**

1. `npx vercel login`.
2. Add `ANTHROPIC_API_KEY` to the Vercel project (dashboard, Settings, Environment Variables, or `npx vercel env add ANTHROPIC_API_KEY`).
3. Run `npx vercel` for a preview, or `npx vercel --prod`.

A short conversation costs about $0.03 for the upload plus about $0.014 a turn (ticket 03 measurements), so roughly $0.10 for five turns. Not verified on Vercel yet: that the `api/*.mjs` functions with named `POST` exports and sharp load there. Try an upload first.
