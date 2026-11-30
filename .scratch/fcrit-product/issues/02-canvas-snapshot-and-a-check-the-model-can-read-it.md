# 02: Canvas Snapshot, and a check that the model can read it

**What to build:** Given an Artefact's photo and a set of Artefact Marks, produce the Canvas Snapshot: one image with every mark drawn as a soft circle carrying its tag (M1, M2…) as a badge on its rim, plus the text list keyed by those tags (author, the Thread and turn that made it, its Insights). Then settle the test plan's open "Snapshot rendering" item with a small paid check: on a few photos with hand-placed circles, the model is asked which piece of the Anatomy each tag sits on, and the answers are compared with where the circles actually are.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] A Snapshot can be rendered from a photo and a list of marks, and viewed as an image for checking by eye.
- [ ] Tags are legible and each badge sits clearly on its own circle, including when circles overlap.
- [ ] The text list matches the tags drawn.
- [ ] The expected cost of the check is stated and approved before it runs (estimate about $0.20).
- [ ] The result (how often the model names the right piece per tag) is recorded in the test plan, along with any rendering change it led to.
