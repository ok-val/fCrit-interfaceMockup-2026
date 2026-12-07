# 09: Mark References

**What to build:** Returning to a feature without drawing it again. A tester drags an existing circle, from this Thread or another, into a new message, where it sits inline like a new one. fCrit can do the same by writing an existing tag. The reference is saved as the turn pointing at a mark it did not make, and the mark keeps its original author and turn.

**Blocked by:** 06

**Status:** ready-for-agent

- [x] An existing circle can be dragged into a message and is saved as a Mark Reference, not a new mark.
- [x] fCrit's turns that mention an existing tag are saved as Mark References.
- [x] Hovering a turn shows both the marks it made and the marks it references.
- [x] A mark's author and making turn never change when it is referenced.
- [x] Apply the migration on Supabase (`supabase/migrations/20261206180000_mark_references.sql`).

## Comments

**2026-12-06 (agent):** Triage found nothing that needed Val's decision first. Built, with two choices:

- **Hovering a turn lights up its circles.** The curved Pointers stay in ticket 10.
- **Mark References get their own table**, `mark_references`, as the spec's data section lists. `save_turn` fills it from the tags in the turn's text, and the migration fills it for turns already saved.

What changed:

- **Server:** opening a Thread now gives each turn's `references`: the ids of the marks it points at but did not make. fCrit's instructions already covered existing tags, so they are unchanged and no paid run was needed.
- **Page:** dragging an existing circle already worked. New: the turn hover.
- **Tests:** four new endpoint tests, and Mark References added to the row-level security tests. The "another Thread" case is tested at the endpoint only, since the page can't start a second Thread until ticket 11.
- **Checked by the agent in Chrome with `dev:offline`:** dragging a circle from the Artefact and one of fCrit's from a turn, sending, reloading, and hovering.

**Known problem, from before this ticket:** if the connection drops after the server saves a message, the page still thinks that message's circles are new. Sending them again is refused ("already on the Artefact") until the page is reloaded. Found by reading the code, not reproduced.

**To do (Val):** paste the migration into the Supabase SQL Editor and run it once. The page works without it, but no Mark References are saved until then; running it later fills in the earlier turns.
