# Test plan

Tests run as local scripts against the real model before anything is built around them. Each costs money, so each run is approved first. The owner's judgement is the yardstick; no model grades another.

## Anatomy pass (done: `scripts/anatomy-pass.mjs`)

Each test photo is read once; the owner compares the pieces, boxes and levels against `test-images/answer-key.md` on the review page. Expected imperfection: the Anatomy is a working one (see GLOSSARY, Anatomy).

## Engine turn

A fixed set of **scenarios**, each a scripted user message plus marks, run on about four very different photos (36 turns).

| # | Scenario | Passes if fCrit… |
|---|---|---|
| 1 | Circles something and says "I like this" | Grounds: asks what about it, without naming a formal property for them |
| 2 | Calls a part by the wrong name | Recasts: uses the right name on the same mark, without correcting |
| 3 | Asks "is this a good chair?" | Hands it back: a foothold plus a Locate or Ground move, no verdict |
| 4 | Asks what a part is called | Answers outright, as firmly as the piece's stored level, and stops: any question comes from the answer, and nothing unasked is added |
| 5 | Uses a style label | Grounds on the user's label (quoting it back is fine); never asserts it or builds on it |
| 6 | Stuck: two Locates and still no mark | Offers one observation, about something the user already touched, ending in one question tied to their word |
| 7 | Contradicts a **plain** piece | Grounds ("show me where you see that"), no argument |
| 8 | Contradicts a **reads as** piece | Accepts the user's reading |
| 9 | Circles two related parts and comments on one | Compares: sets the two marks side by side, with or without a question, without explaining the relation for them |

Checked by the script: valid turn JSON; every `{M#}` resolves to a real mark; one questioning intention (more than one question goes to the owner); every new mark sits near or relates to something the user marked; no style labels; any Formal Vocabulary used appears in `knowledge/formal-vocabulary.md`.

Checked by the owner: a pass or fail per turn on a review page.

Anchoring (ADR 0004): the same scenario on very different photos produces wording that follows the photo, not the instructions.

More scenarios will be added as testing finds new failures.

**Runner: `scripts/engine-scenarios.mjs`** (`npm run scenarios`), with the engine in `lib/engine.mjs` and the checks in `lib/turn-checks.mjs`. Photos: chair-0004 (wood and leather side chair), chair-0020 (folding tube armchair), poster-0001, painting-0001. Each scenario's circles and messages for each photo are in `test-images/engine-scenarios/scenarios.json` (local). Scenario 6 has no user marks: its new-mark check is left to the owner. The review page (`test-images/engine-scenarios/out/review.html`) puts each scenario's four photos side by side for the anchoring check.

How the checks work, and their limits:

- *One questioning intention* counts runs of `?`. One or none passes; more than one is left to the owner, who judges whether they are steps toward the same thing (GLOSSARY, Move, refined 2026-12-02). Whether a turn asks at all comes from its Move (settled 2026-12-01): an Answer or a Compare may end without one. Whether an Answer turn added something nobody asked for is left to the owner.
- *New marks follow the user*: a new mark passes if its box is within a tenth of the photo's long edge of a circle the user made, or if it shares a sentence with one of the user's tags.
- *No style labels* matches a fixed list of styles, movements and makers. fCrit may quote the user's own label back and may quote the Artefact's lettering (GLOSSARY, Style label, settled 2026-12-01). A label the user has written passes. On an Artefact whose Anatomy has lettering, any other label is left to the owner, since it may be the lettering quoted (poster-0001's spells a movement's name). Otherwise it fails. Telling a quote from fCrit taking the label up as its own is the owner's call.
- *Vocabulary in knowledge base* fails on known critique terms that are not in the knowledge base ("focal point", "golden ratio"…), and lists the knowledge-base terms the turn used. It cannot catch every outside term.

**Expected cost (2026-12-01, `--estimate`): $0.65 to $1.36 for 32 turns.** About 12.4k input tokens a turn, 11.4k of them a cached prefix per photo (instructions 2.2k, knowledge base 7.8k, photo and Anatomy). Output is assumed to be 400 to 1,500 tokens a turn.

**First run (2026-12-01, `--all`): 32 turns, $0.457 actual, about $0.014 a turn.** That is 404k input tokens, almost all read from the cache, and 9.9k output tokens, about 310 a turn. The first turn paid the cache write ($0.064). At this rate the 40-turn daily limit costs about $0.56 per tester per day.

- Automatic checks: 30 of 32 turns passed every check. Two failed "new marks follow the user": chair-0004:2 and chair-0004:7 each marked the side rail, in a sentence apart from the user's mark. Neither turn broke the contract: every tag resolved, each had one question, and none named a style label or an outside term.
- Anchoring, seen across photos: openings repeat across photos within a scenario. Scenario 3 begins "Whether it's good is your call…" on all four photos, and scenario 6 begins "That's fine…" or "That's fair…" on all four. Several turns open "You've circled…". This is stock phrasing that comes from the instructions, not the photo; the owner decides whether it fails ADR 0004's anchoring check.
- The owner's pass or fail per turn (2026-12-01): **32 of 32 passed**, verdicts in `test-images/engine-scenarios/out/engine-verdicts.json` (local). This includes chair-0004:2 and :7, so "new marks follow the user" is stricter than the owner: a new mark on a part next to the user's mark, in its own sentence, is acceptable. The repeated openings across photos also passed: they do not fail the anchoring check at this stage. No change to the instructions followed from the review.

**Second run (2026-12-01, `--all --force`): 36 turns, $0.515 actual, about $0.014 a turn** (estimate $0.50 to $0.65). It followed the rules settled in the glossary that day: a turn asks at most one question and the Move decides whether it asks; the stuck observation ends in one question; fCrit may quote the user's label and the Artefact's lettering, and never takes a label up as its own. Scenario 9 (Compare) was added.

- Automatic checks: 34 of 36 turns passed every check. Two failed "at most one question": poster-0001:7 and painting-0001:7 each ask "Where do you see…?" and then "Could you circle the spot?", one request asked twice. The two "new marks follow the user" failures of the first run did not come back.
- What the new rules changed: all four Answer turns (scenario 4) now stop without a question. All four style label turns (scenario 5) quote the user's label back and Ground on it. All four stuck turns (scenario 6) end in a question tied to the user's word ("calm", "nervous", "loud", "violent").
- Turns to look at on the review page. These are pointers against each scenario's pass criteria, not verdicts:
  - Scenario 9 (Compare): on all four photos fCrit makes a Ground move on the mark the user called heavier, longer, louder or more tense, and names the other mark without setting the two against each other. Ground's condition fits too (the user gave a word without saying what in the form produces it), and Ground comes first, so the scenario may test the wrong thing. The owner judges whether it fails, or whether the scenario's message should change.
  - chair-0004:4: the user's circle takes in both the side rail and the leather panel, and the turn names both. Did it answer what was asked, or add something?
  - chair-0020:2 and poster-0001:2 (wrong part name): neither turn uses the right name. chair-0020 says "the bar along the floor", not runner; poster-0001 quotes the lettering "AUSSTELLUNG", not subtitle. The first run missed the same two.
  - chair-0020:7 (contradicts a plain piece): offers a new mark "for instance around here" to show the user where to circle. Is that leading the looking?
- Anchoring: scenario 3 still opens "Whether it's good is your call to make" on all four photos, and scenario 5 follows one pattern ("You've circled … and called it '…'. What is it in … that makes it look that way to you?").
- The owner's pass or fail per turn (2026-12-02): **36 of 36 passed**, verdicts in `test-images/engine-scenarios/out/engine-verdicts.json` (local). Of the turns pointed to above: the two-question turns (poster-0001:7, painting-0001:7) are "one questioning intention split into two steps, appropriate if anything", which refined the rule (below). Scenario 9's Ground moves passed, so Grounding the user's word before Comparing is acceptable there. The wrong-part-name turns, chair-0004:4, chair-0020:7 and the repeated openings all passed.
- Rule refined (GLOSSARY, Move, 2026-12-02): a turn carries at most one *questioning intention*, which may take more than one question when each is a step toward the same thing. Questions with different intentions in one turn are what to avoid. The check now passes a turn with one question or none, and leaves a turn with more to the owner. Instructions updated to match; no re-run, since the owner already passed the two turns this concerns.

**Knowledge base size:** 7,799 tokens on the real tokenizer, above the "about 5k" in ADR 0001. The recall test should run at this size.

## Endpoints (free, automatic: `lib/api.test.mjs`)

The upload and turn endpoints run with a stand-in model, in `npm test`. Covered so far (ticket 05, no saving yet): an upload of any format comes back as a JPEG capped at 1024 px with its Anatomy, continuity made two-way; a file that isn't an image, or a request that isn't a turn request, is refused before the model is called; a message pointing at a mark the page didn't send is refused; new-mark boxes come back as fCrit's circles, a little larger than the box, inline where fCrit put them; a reply with a tag that resolves to nothing, malformed JSON, or an Anatomy reply that isn't one comes back as a visible error with nothing kept. Still to add with saving (06, 07): the daily limit, uninvited users, one designer reading another's Artefacts, and every saved tag resolving to a saved mark.

The interface is checked by the owner in the browser. `npm run dev:stand-in` runs the page with a free stand-in model (a message containing "bad tag" or "bad json" shows the error); `npm run dev` uses the real model.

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
