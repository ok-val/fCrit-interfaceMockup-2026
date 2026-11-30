# 05: Tracer bullet on Vercel

**What to build:** The first version the owner can use. In the existing interface, deployed on Vercel: upload a photo (it is normalised and its Anatomy worked out), draw a soft circle on the Artefact, drag it into a message, send it, and get fCrit's turn back with its words and any new circles shown inline and drawn on the Artefact. One Thread, no sign-in, nothing saved beyond the page. The turn goes through a Vercel function that calls the engine from 03 and turns each new-mark box into a soft circle a little larger than the box.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] A photo of any common format and size can be uploaded; the Anatomy is worked out once and never shown as pre-cut parts.
- [ ] A circle dragged into the message sits inline where it was dropped.
- [ ] fCrit's turn appears with inline circles, and its new circles appear on the Artefact in fCrit's colour.
- [ ] A reply with a tag that resolves to nothing, or malformed JSON, shows a visible error rather than failing silently.
- [ ] The API key stays on the server.
- [ ] The owner can run a short conversation on the deployed site.
