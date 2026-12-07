# 13: Anatomy disagreements

**What to build:** The Anatomy is a working one. When a tester's reading of a "reads as" or "open" piece differs from fCrit's (whether two parts are one, what a shape depicts), the tester's reading replaces fCrit's for that Artefact, marked as the tester's, with fCrit's original kept underneath. When a tester disputes a "plain" piece, fCrit keeps its reading and makes a Ground move ("show me where you see that join"), never an argument. When a tester uses their own name for a piece, the piece keeps both names and fCrit recasts rather than corrects. Stored "continuous with" links are always two-way.

**Blocked by:** 03, 06

**Status:** ready-for-agent

- [x] A tester's reading of a "reads as" or "open" piece is saved, used in later turns, and fCrit's original is still stored.
- [x] Scenarios 7 and 8 from the test plan pass on the review page.
- [x] A tester's own name for a piece is stored beside the conventional name.
- [x] Saved Anatomies have reciprocal "continuous with" links.
- [x] Apply the migration on Supabase (`supabase/migrations/20261208000000_anatomy_disagreements.sql`).

## Comments

**2026-12-07 (agent):** Built. Settled with Val first:

- **A disputed plain piece can change,** but only after fCrit has asked and the tester has circled the place in a later message. fCrit judges whether the photo supports it.
- **A join with only one plain piece** goes to the tester at once.

Choices made:

- **The newest reading wins.** Coming back to fCrit's reading ends a dispute.
- **Not saved:** metaphors, and another piece's name used by mistake.
- **fCrit's reply has a hidden `heard` field** saying what the message said about the Anatomy. `lib/disagreements.mjs` decides what counts, and a new table keeps it. fCrit's original is never edited.

To do:

- **Val:** run the migration in the Supabase SQL Editor before deploying. Until then, a turn where fCrit hears a reading or name fails with an error.
- **Paid run, awaiting approval:** scenarios 7 and 8 on four photos (8 turns, $0.35 to $0.53). The review page now shows what each turn would save.

**2026-12-07 (agent):** Val applied the migration and approved the run. 8 turns, $0.209. Scenario 8 looks right on all four photos. Scenario 7 looks right on three; poster-0001:7 accepts the dispute instead of asking. Details are in `docs/test-plan.md`. Still open: Val's pass or fail per turn on the review page.

**2026-12-07 (agent):** Val passed scenario 8 on all four photos. fCrit's instructions were tightened for poster-0001:7 and scenario 7 re-run ($0.148): all four photos now ask to be shown. Val passed all four, so every box is ticked.
