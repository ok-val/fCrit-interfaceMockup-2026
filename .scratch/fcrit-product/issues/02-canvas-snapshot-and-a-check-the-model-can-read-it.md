# 02: Canvas Snapshot, and a check that the model can read it

**What to build:** Given an Artefact's photo and a set of Artefact Marks, produce the Canvas Snapshot: one image with every mark drawn as a soft circle carrying its tag (M1, M2…) as a badge on its rim, plus the text list keyed by those tags (author, the Thread and turn that made it, its Insights). Then settle the test plan's open "Snapshot rendering" item with a small paid check: on a few photos with hand-placed circles, the model is asked which piece of the Anatomy each tag sits on, and the answers are compared with where the circles actually are.

**Blocked by:** 01

**Status:** ready-for-agent

- [x] A Snapshot can be rendered from a photo and a list of marks, and viewed as an image for checking by eye.
- [x] Tags are legible and each badge sits clearly on its own circle, including when circles overlap.
- [x] The text list matches the tags drawn.
- [x] The expected cost of the check is stated and approved before it runs (estimate about $0.15).
- [x] The result (how often the model names the right piece per tag) is recorded in the test plan, along with any rendering change it led to.

## Comments

**2026-12-01 (agent):** Renderer done in `lib/snapshot.mjs` (`renderSnapshot(photo, marks)` returns the image, the text list, and each tag with its mark id and badge position), tested in `lib/snapshot.test.mjs`. Badges are placed round each mark's own rim, starting top right, clear of other circles' lines, other badges and the photo edge; badge size scales with the photo, with a floor for small photos. `npm run snapshot -- <photo> <marks.json>` renders one to look at. The check is `scripts/snapshot-check.mjs`: 27 hand-placed circles on chair-0004, chair-0010, chair-0001 (small) and poster-0001, in `test-images/snapshot-check/marks.json` (local). The model picks each tag's piece from that photo's piece names (no boxes, no clean photo, so it is harder than the engine's setup). `--render` and `--estimate` are free: 5,085 input tokens. Expected cost $0.05 to $0.15. Waiting for the owner's approval before `npm run snapshot-check -- --all`. Known weak spot: on a small feature the badge can cover part of what its own circle marks (poster M2 on the year numerals, M3 on the signature).

**2026-12-01 (agent):** Owner approved; ran `npm run snapshot-check -- --all`. 26 of 27 tags read right, about $0.057 (6,498 in / 1,553 out). The miss (chair-0001 M4) was a circle taking in both the front right leg and the floor runner, so the placement was ambiguous; it was not a rendering fault. Poster M2 and M3 were read right even with their badges partly covering the feature. No rendering change. Recorded in `docs/test-plan.md`.
