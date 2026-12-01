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

**Runner: `scripts/engine-scenarios.mjs`** (`npm run scenarios`), with the engine in `lib/engine.mjs` and the checks in `lib/turn-checks.mjs`. Photos: chair-0004 (wood and leather side chair), chair-0020 (folding tube armchair), poster-0001, painting-0001. Each scenario's circles and messages for each photo are in `test-images/engine-scenarios/scenarios.json` (local). Scenario 6 has no user marks: its new-mark check is left to the owner. The review page (`test-images/engine-scenarios/out/review.html`) puts each scenario's four photos side by side for the anchoring check.

How the checks work, and their limits:

- *One question* counts runs of `?`. The instructions ask for exactly one question per turn, an Answer turn included. The glossary says "at most one", so the owner should settle which rule holds.
- *New marks follow the user*: a new mark passes if its box is within a tenth of the photo's long edge of a circle the user made, or if it shares a sentence with one of the user's tags.
- *No style labels* matches a fixed list of styles, movements and makers. It fails on any mention, including the user's own label repeated back: the instructions say not to repeat it. poster-0001's lettering spells a movement's name, so a turn that quotes the lettering will fail this check, and the owner judges it.
- *Vocabulary in knowledge base* fails on known critique terms that are not in the knowledge base ("focal point", "golden ratio"…), and lists the knowledge-base terms the turn used. It cannot catch every outside term.

**Expected cost (2026-12-01, `--estimate`): $0.65 to $1.36 for 32 turns.** About 12.4k input tokens a turn, 11.4k of them a cached prefix per photo (instructions 2.2k, knowledge base 7.8k, photo and Anatomy). Output is assumed to be 400 to 1,500 tokens a turn.

**First run (2026-12-01, `--all`): 32 turns, $0.457 actual, about $0.014 a turn.** That is 404k input tokens, almost all read from the cache, and 9.9k output tokens, about 310 a turn. The first turn paid the cache write ($0.064). At this rate the 40-turn daily limit costs about $0.56 per tester per day.

- Automatic checks: 30 of 32 turns passed every check. Two failed "new marks follow the user": chair-0004:2 and chair-0004:7 each marked the side rail, in a sentence apart from the user's mark. Neither turn broke the contract: every tag resolved, each had one question, and none named a style label or an outside term.
- Anchoring, seen across photos: openings repeat across photos within a scenario. Scenario 3 begins "Whether it's good is your call…" on all four photos, and scenario 6 begins "That's fine…" or "That's fair…" on all four. Several turns open "You've circled…". This is stock phrasing that comes from the instructions, not the photo; the owner decides whether it fails ADR 0004's anchoring check.
- The owner's pass or fail per turn (2026-12-01): **32 of 32 passed**, verdicts in `test-images/engine-scenarios/out/engine-verdicts.json` (local). This includes chair-0004:2 and :7, so "new marks follow the user" is stricter than the owner: a new mark on a part next to the user's mark, in its own sentence, is acceptable. The repeated openings across photos also passed: they do not fail the anchoring check at this stage. No change to the instructions followed from the review.

**Knowledge base size:** 7,799 tokens on the real tokenizer, above the "about 5k" in ADR 0001. The recall test should run at this size.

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
