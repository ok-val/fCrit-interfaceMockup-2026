# 22: fCrit hints where to look when the user is vague

**What to build:** When the user is vague, fCrit helps them start by circling one place and asking what they notice there. It gives away *where* to look, never *what* is there or why it chose the place. Today fCrit can't circle a place the user hasn't already touched, and offers something of its own only after two failed requests to point. This adds **Hint** as the seventh Move and removes the "stuck" rule. The rules are in `GLOSSARY.md` (**Move**, **Artefact Mark**).

**How fCrit responds**

| The user | fCrit's turn |
|---|---|
| says something specific | follows it, with no Hint |
| asks where to look ("where should I start?", "what's interesting here?") | Hint straight away |
| names only a rough place ("something about the bottom") | Hint straight away, inside that place |
| names a quality but no place ("it feels heavy") | Locate, offering broad areas to choose between, in words and with no circle; Hint if the next message is still vague |
| names neither ("it's nice") | asks what makes it so; Hint if the next message is still vague |
| gives nothing back after a Hint, or asks for another | stays on that place with no new circle, and narrows the question to one aspect, as a real choice |
| gives nothing back again | stops giving clues: respectfully invites them to take their time and begin by circling anything that catches their eye, with no question and no circle |

- **Where the circle goes.** Where fCrit sees the user's quality most strongly, presented as a place to look and never as the answer. With no quality named, where something happens in the form: a junction, a change of direction, an interruption. A Hint has exactly one new circle.
- **The choice of areas is a real one.** It doesn't give away which area fCrit has in mind. If the user picks one of the areas, that is a rough place, so a Hint inside it follows.
- **Another Hint is earned** by saying something about the last one, however small. Saying the place doesn't interest them counts: fCrit then asks what does catch their eye.
- **The stop is strict.** After it, even "where should I look?" gets the invitation again, not a Hint. Hints come back once the user has circled or observed something themselves.
- **The count is per Thread.** A new Thread starts fresh.
- **When the user circled the place themselves** ("I like this ◯") and then can't say more, fCrit stays on their circle and narrows the question there. It doesn't hint elsewhere, and the same stop applies.
- **Unchanged.** "Is this a good chair?" is still handed back without a verdict. fCrit still marks a formal relation to what the user is attending to. Ground still comes before Reframe.

**For whoever builds it**

- The instructions state these rules in plain words with no sample dialogue (ADR 0004). The example lines in this ticket and the glossary stay out of them.
- fCrit works out where it is (asked once, hinted, narrowed, stopped) by reading the Thread so far. Nothing new is stored. If the model can't follow the count reliably, bring that to Val before adding state.
- The automatic check "new marks follow the user" would fail a correct Hint, since a Hint goes where the user hasn't been. The check needs to know which scenarios expect a Hint.

**Not in this ticket:** the didactic move (questions with marked options, relation and contrast exercises) and the first principles for `concept.md`. Both are in `open-questions.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] fCrit's instructions hold the seven Moves and the rules above, with no sample dialogue. The "stuck" rule and the ban on leading the user's looking are gone.
- [ ] `docs/test-plan.md` and the scenario runner replace scenario 6 ("Stuck") and add the new cases, each on the four photos:
  - 6: still vague after one ask: Hint
  - 10: asks where to look: Hint
  - 11: names a rough place: Hint inside it
  - 12: names a quality but no place: Locate with broad areas, no circle
  - 13: names neither: a question, no circle
  - 14: nothing back after a Hint: same place, narrowed, no new circle
  - 15: nothing back again: the invitation, no question, no circle
  - 16: asks where to look after the stop: the invitation again, no circle
  - 17: circled a place and can't say more: narrows on their circle, no new circle
  - 18: circles something after the stop: fCrit picks up their circle
- [ ] The automatic checks pass a Hint with exactly one new circle where a scenario expects one, fail any new circle where it expects none, and still check that other new marks follow the user. They are unit tested.
- [ ] The expected cost of the paid run is stated and approved by Val before it starts. At the $0.014 a turn measured in ticket 03, all 18 scenarios on four photos (72 turns) would be about $1; the runner's own estimate replaces this figure.
- [ ] Val has marked every turn on the review page. Scenarios 1 to 5 and 7 to 9 still pass.
- [ ] In Val's judgement, no Hint says what is there, explains why the place was chosen, or presents it as the answer, and the wording follows each photo instead of repeating a stock phrase.
- [ ] The spec's user story 31 and its Engine paragraph match the new rules.
