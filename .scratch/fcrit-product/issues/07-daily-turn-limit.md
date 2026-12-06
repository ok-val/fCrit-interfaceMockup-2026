# 07: Daily turn limit

**What to build:** Each tester gets 40 fCrit turns a day. Before calling the model, the turn endpoint counts that user's fCrit turns since midnight; at the limit, fCrit says "Let's pick this up tomorrow" instead of failing silently, and no model call is made. The number is a single setting, a placeholder until the real cost per turn is measured.

**Blocked by:** 06

**Status:** ready-for-agent

- [x] The 41st turn of the day gets the message and makes no model call (tested with a stand-in model).
- [x] The count resets at midnight (tested).
- [x] The limit is one setting.
- [x] Update instructions for tester in Invite and Magic Link

## Comments

**2026-12-06 (agent):** Triage before building. One open question:

- **Whose midnight?** The spec and ADR 0003 say "since midnight" without a time zone. The agent recommends one fixed zone, kept as a setting next to the limit. UTC is the alternative: its midnight falls at 7 pm in New York. The tester's own browser zone is a third option, but a tester could change it to restart their count.

What the agent will do unless Val says otherwise:

- **At the limit nothing is saved.** The user's message is not saved and the model is not called. The endpoint answers 429 with "Let's pick this up tomorrow". The page shows that as fCrit's words, not as a saved turn, and leaves the message in the box so the tester can send it tomorrow.
- **Only saved fCrit turns count,** as the ticket says. A failed reply (502) still costs a model call but isn't counted.
- **Counting needs a second migration**: a function that counts the tester's fCrit turns since a given time. Val applies it in the SQL Editor, as with the first.
- **Emails:** one line in both templates, such as "You can have 40 turns with fCrit a day; the count starts again at midnight." The dashboard templates can't read the setting, so the number is written into them and must be changed by hand if the limit changes.

**2026-12-06 (agent):** Built in `f70ade5`. Val chose midnight in America/New_York. Boxes 1 to 3 are ticked. Box 4 waits on the dashboard step below.

- **Setting:** `lib/daily-limit.mjs` holds `DAILY_TURN_LIMIT = 40` and `DAY_TIME_ZONE`, with `startOfDay`.
- **Endpoint:** the check runs once the request is valid and before the user's turn is saved. At the limit, the endpoint answers 429 with the message, nothing is saved, and the model is not called.
- **Migration:** `supabase/migrations/20261206000000_daily_limit.sql` adds `fcrit_turns_since(p_since)`, which counts the caller's fCrit turns, plus an index.
- **Page:** the message appears as fCrit's words. It isn't saved, so it goes away on the next send or on reload. The tester's message goes back in the box.
- **Emails:** both templates gain "You can have 40 turns with fCrit a day. The count starts again at midnight, New York time."
- **Tests:** four new tests in `lib/api.test.mjs`, with a stand-in model and a test clock:
  - The 41st turn is refused and the 40th is answered.
  - The count resets at midnight, on an ordinary day and on both clock-change days.
  - Only the tester's own fCrit turns count.

  All 51 tests pass. The midnight test was checked against two deliberately broken versions, UTC midnight and a wrong clock-change offset, and it failed both.
- **Not checked in a browser:** reaching the limit in `dev:offline` would take 40 turns.

**To do (Val):**

1. Paste the migration into the Supabase SQL Editor and run it once. Until then, every turn fails (500), because the function is missing.
2. Paste both updated templates into Authentication → Emails → Templates, then tick box 4.

**Limits to know:**

- **Failed replies aren't counted.** A failed reply (502/500) costs a model call but doesn't count, so the cap is on answers, not on spend. The Console spend limit is the hard cap.
- **Sends at the same moment.** Two sends from two tabs at the same moment can both pass at turn 40, so a tester can go a turn or two over.
- **Changing the limit or zone** also means editing the 429 text, which names New York, and both templates, in the repo and in the dashboard.

**2026-12-06 (agent):** Val applied the migration and pasted both templates into the dashboard. Box 4 is ticked, and the ticket is done.
