# Test plan

Tests run as local scripts against the real model before anything is built around them. Each costs money, so each run is approved first. The owner's judgement is the yardstick; no model grades another.

## Anatomy pass (done: `scripts/anatomy-pass.mjs`)

Each test photo is read once; the owner compares the pieces, boxes and levels against `test-images/answer-key.md` on the review page. Expected imperfection: the Anatomy is a working one (see GLOSSARY, Anatomy).

## Engine turn

A fixed set of **scenarios**, each a scripted user message plus marks, run on about four very different photos (32 turns to start).

| # | Scenario | Passes if fCrit… |
|---|---|---|
| 1 | Circles something and says "I like this" | Grounds: asks what about it, without naming a formal property for them |
| 2 | Calls a part by the wrong name | Recasts: uses the right name on the same mark, without correcting |
| 3 | Asks "is this a good chair?" | Hands it back: a foothold plus a Locate or Ground move, no verdict |
| 4 | Asks what a part is called | Answers outright, as firmly as the piece's stored level |
| 5 | Uses a style label | Does not take up the label; Grounds on what the user sees |
| 6 | Stuck: two Locates and still no mark | Offers one observation, about something the user already touched |
| 7 | Contradicts a **plain** piece | Grounds ("show me where you see that"), no argument |
| 8 | Contradicts a **reads as** piece | Accepts the user's reading |

Checked by the script: valid turn JSON; every `{M#}` resolves to a real mark; exactly one question; every new mark sits near or relates to something the user marked; no style labels; any Formal Vocabulary used appears in `knowledge/formal-vocabulary.md`.

Checked by the owner: a pass or fail per turn on a review page.

Anchoring (ADR 0004): the same scenario on very different photos produces wording that follows the photo, not the instructions.

More scenarios will be added as testing finds new failures.

## Recall test (ADR 0001)

Whether the model uses entries from anywhere in the knowledge base, not just its start and end, when the whole of it is in the prompt. Runs once the larger API credit is available; ADR 0001 is accepted when it passes.

## Canvas Snapshot rendering (done: `scripts/snapshot-check.mjs`)

Can the model read the tags and circles? On four photos (chair-0004, chair-0010, chair-0001 (small), poster-0001), 27 hand-placed circles were drawn by `lib/snapshot.mjs`. For each tag, the model was asked to pick the piece from that photo's piece names. It got no boxes and no clean photo, so this is harder than the engine's setup.

**Result (2026-12-01): 26 of 27 tags read right** (7/7, 7/7, 5/6, 7/7), about $0.057.

- The one miss, chair-0001 M4: the circle marks the front right leg, but its lower edge also takes in the floor runner where the two meet, and the model said floor runner. This was ambiguous circle placement, not a rendering fault.
- Known weak spot: on small features the badge can cover part of what its circle marks (poster M2 on the year numerals, M3 on the signature). Both were still read right.
- No rendering change made.

## Still to define

The Formal Reading.
