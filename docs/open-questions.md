# Open questions

Questions for the owner that are still to settle. When one is settled, strike it through, add the date and the answer, and update the doc it affects.

## From the first engine scenario run (ticket 03, 2026-12-01)

1. **One question per turn: exactly, or at most?** The ticket, the test plan and the engine's instructions say *exactly* one question per turn. The glossary (Move) says *at most* one. Today every turn ends with a question, even an Answer turn. Affects: `GLOSSARY.md` or `lib/engine.mjs` and the "one question" check in `lib/turn-checks.mjs`.

2. **Should fCrit never repeat the user's style label?** The glossary says fCrit asks "what in the form makes it look that way". The instructions go further and say not to repeat the label at all, and the check fails a turn on any mention, including quoting lettering in the Artefact itself (poster-0001 reads "BAUHAUS"). Is that the rule? Affects: `lib/engine.mjs` and the "no style labels" check.

3. **The knowledge base is larger than ADR 0001 assumes.** It is 7,799 tokens on the real tokenizer, against the ADR's "about 5k". Should the recall test run at this size, or should the knowledge base be trimmed first? Affects: `docs/adr/0001-knowledge-base-in-the-prompt.md`, `knowledge/formal-vocabulary.md`.

4. **Repeated openings across photos (anchoring, ADR 0004).** Within a scenario, turns open the same way on all four photos: scenario 3 "Whether it's good is your call…", scenario 6 "That's fine/fair…", and several turns "You've circled…". Does this fail the anchoring check, and should the instructions change? Affects: `lib/engine.mjs`.

5. **Turns to look at on the review page** (`test-images/engine-scenarios/out/review.html`). These are pointers against each scenario's pass criteria, not verdicts:
   - chair-0004:7 (contradicts a plain piece): extends to another joint instead of asking the user to show where.
   - poster-0001:7 (contradicts a plain piece): accepts the user's reading ("One ring, then…").
   - chair-0020:2 (wrong part name): repeats "footrest" instead of using the right name (runner).
   - poster-0001:2 (wrong part name): says "this line of lettering", never the right name (subtitle).
   - chair-0004:4 (what is this called?): answers, then adds an observation nobody asked for about the panel below.

   Any change to the instructions that follows from the owner's pass or fail is the last open box on ticket 03.
