# 03: One engine turn, and the eight-scenario runner

**What to build:** A local script that produces one fCrit turn. In: the photo, its stored Anatomy, the Canvas Snapshot, the Thread so far, and the user's message with inline marks. Out: a turn in the agreed contract:

```
{ "text": "...{M3}...{N1}...",
  "new_marks": [{ "id": "N1", "box": [x1, y1, x2, y2] }] }
```

The instructions state rules in plain words with no sample dialogue (ADR 0004): the six Moves, one question per turn, Ground before Reframe, the Answer boundary, speaking of a piece as firmly as its level, disagreements settled by level, recasting rather than correcting, no Style labels, marking only in relation to what the user is attending to. The whole knowledge base sits in the cached part of the prompt. A scenario runner plays the eight scenarios in the test plan on about four very different photos and builds a review page where the owner marks each turn pass or fail.

**Blocked by:** 02

**Status:** resolved

- [x] One turn can be produced from the command line for a chosen photo and scenario.
- [x] The runner checks automatically: valid turn JSON; every tag resolves to a real or new mark; exactly one question; every new mark sits near or relates to a mark the user made; no Style labels; any Formal Vocabulary used appears in the knowledge base.
- [x] The review page shows each turn with its circles drawn on the photo, the automatic check results, and a pass/fail control for the owner.
- [x] The same scenario on different photos can be compared side by side (the anchoring check).
- [x] Expected cost is stated and approved before any paid run (estimate $0.80–1.20 for 32 turns); the actual cost per turn is reported.
- [x] Results that change the test plan or the instructions are recorded.
- [x] After the question and style label rules are settled: scenario 9 (Compare) added, and all 36 turns re-run (cost approved first) and reviewed by the owner.

## Comments

**2026-12-01 (agent):** Built; the paid run is waiting for the owner's approval.

- Engine: `lib/engine.mjs`. `runTurn(client, input)` takes the photo, the stored Anatomy, the knowledge base, the canvas marks, the Thread and the user's message. Texts refer to marks as `{markId}`. It renders the Canvas Snapshot, sends the model the instructions and the whole knowledge base as a cached system prompt, then the photo and Anatomy (a second cache point), the Snapshot and its list, the Thread and the message. It reads the reply against the contract and translates `{M#}` back to mark ids. A reply that breaks the contract throws, saying why. `boxToCircle` turns a new mark's box into a soft circle. Tested with a stand-in model in `lib/engine.test.mjs`.
- Checks: `lib/turn-checks.mjs`, tested in `lib/turn-checks.test.mjs`. Valid turn; tags resolve; one question; new marks follow the user; no style labels; vocabulary in the knowledge base. How each works and its limits are in `docs/test-plan.md`.
- Runner: `npm run scenarios`. `-- chair-0004:3` runs one turn, `-- --all` runs all 32, `--render` and `--estimate` are free, `--review` rebuilds the page. It runs on chair-0004, chair-0020, poster-0001 and painting-0001. Circles and messages are in `test-images/engine-scenarios/scenarios.json` (local); all 24 circles were checked by eye on the rendered Snapshots. Results and the review page are in `test-images/engine-scenarios/out/`: each scenario's four photos sit side by side, with circles drawn (the user's pink, fCrit's dashed teal), checks, a pass/fail control and a note per turn, saved in the browser, and "Download verdicts".
- Expected cost of `--all`: **$0.65 to $1.36** (about 12.4k input tokens a turn, 11.4k of them cached per photo; 400 to 1,500 output tokens assumed).
- Recorded for the owner in the test plan:
  - The knowledge base is 7,799 tokens, not the "about 5k" in ADR 0001.
  - The instructions and check ask for *exactly* one question (ticket, test plan), while the glossary says *at most* one. Which holds?
  - The instructions say not to repeat the user's style label, and the check fails any mention of one.

**2026-12-01 (agent):** Owner approved; ran `npm run scenarios -- --all`. 32 turns, $0.457 actual (about $0.014 a turn, about 310 output tokens a turn). 30 of 32 passed every automatic check; chair-0004:2 and :7 failed "new marks follow the user". Results, and the repeated openings across photos (anchoring), are recorded in `docs/test-plan.md`. Review page: `test-images/engine-scenarios/out/review.html`. Still open: the owner's pass/fail per turn, and any change to the instructions that follows from it (last box).

**2026-12-01 (agent):** Owner review done: **32 of 32 turns passed** (`test-images/engine-scenarios/out/engine-verdicts.json`, local; no notes). Recorded in `docs/test-plan.md`:

- The owner passed both turns that failed "new marks follow the user" (chair-0004:2 and :7). The check is stricter than the owner; it stays as a flag for review, not a failure.
- The repeated openings across photos (scenario 3 "Whether it's good is your call…", scenario 6 "That's fine/fair…", "You've circled…") passed too, so they do not fail the anchoring check for now.
- No change to the instructions follows from the review, so the last box is ticked. `docs/open-questions.md` is removed; open questions live in ticket comments.

Two rule questions from the first comment are still open for the owner. Neither blocks 05 (both settled below, 2026-12-01):

- One question per turn: *exactly* (instructions, check, test plan) or *at most* (glossary, Move)? Today every turn ends with a question, an Answer turn included.
- Never repeat the user's style label, even when quoting lettering in the Artefact (poster-0001 reads "BAUHAUS")? The glossary only asks fCrit to ask what in the form makes it look that way.

The knowledge base size question (7,799 tokens, not about 5k) moves to 04.

**2026-12-01 (agent):** Both rule questions settled with the owner, in `GLOSSARY.md`:

- **Questions:** a turn asks at most one question, and whether it asks comes from its Move, never from a quota. Ground, Locate, Extend and Reframe end in exactly one. Answer answers and stops, unless the answer opens something the user is already looking at, and adds nothing unasked (chair-0004:4 padded itself with an observation and a stock question). Compare may leave the user to look. The stuck observation always ends in one question tied to the user's word. Why: a question on every turn reads as an interrogation, and forced questions come out tepid.
- **Style labels:** fCrit may quote the user's own label back to unpack it ("what here makes it look Scandinavian to you?") and may quote lettering in the Artefact; it never asserts, builds on or volunteers a label.
- **Scenario 9** added: the user circles two related parts and comments on one; passes if fCrit Compares, with or without a question, without explaining the relation. Circles on all four photos checked by eye on rendered Snapshots.

Changed: the instructions in `lib/engine.mjs`; the checks in `lib/turn-checks.mjs` ("at most one question"; a style label passes when the user wrote it, goes to the owner on an Artefact with lettering, and fails otherwise), tested; scenarios 4 to 6 and 9 in the runner and `docs/test-plan.md`. Next: the re-run of all 36 turns, about **$0.50 to $0.65**, awaiting the owner's approval (`npm run scenarios -- --all --force`).

**2026-12-01 (agent):** Owner approved; ran `npm run scenarios -- --all --force`. 36 turns, **$0.515 actual** (about $0.014 a turn). 34 of 36 passed every automatic check; poster-0001:7 and painting-0001:7 failed "at most one question" (a "Where…?" followed by "Could you circle it?"). Answer turns now stop without a question, style label turns quote the user's label, and stuck turns end in one question tied to the user's word. Results and the turns to look at are in `docs/test-plan.md`. The main one is scenario 9: on all four photos fCrit Grounds on the one mark instead of Comparing, which may mean the scenario tests the wrong move. Review page: `test-images/engine-scenarios/out/review.html`. Still open: the owner's pass or fail per turn (last box).

**2026-12-02 (agent):** Owner review of the second run done: **36 of 36 turns passed** (`test-images/engine-scenarios/out/engine-verdicts.json`, local). On poster-0001:7 and painting-0001:7, which the check had failed for asking two questions, the owner's notes say: "one questioning intention split into two steps, appropriate if anything". That refined the rule in `GLOSSARY.md` (Move): a turn carries at most one *questioning intention*, which may take more than one question when each is a step toward the same thing; questions with different intentions are what to avoid. The instructions say so, and the check (now "one questioning intention") passes one question or none and leaves more to the owner, tested. No re-run: the owner already passed the two turns this concerns. Scenario 9's Ground moves also passed. All boxes are ticked; 05 is unblocked.

**2026-12-17 (agent):** The "stuck" rule (scenario 6) and "mark only in relation to what the user is attending to" are replaced by ticket 22: when the user is vague, fCrit may circle one place for them to look at, as a Hint.
