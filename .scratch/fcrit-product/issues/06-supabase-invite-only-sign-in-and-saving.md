# 06: Supabase: invite-only sign-in and saving

**What to build:** Invited testers sign in, and their work is saved (ADR 0002, ADR 0003). The owner invites from the Supabase dashboard; testers sign in by email link or the 6-digit code in the same email; anyone not invited is told fCrit is invite-only. Artefacts (with their normalised photo and stored Anatomy), Threads, turns and Artefact Marks are saved, with row-level security so each tester sees only their own. Marks record the image they sit on, the turn and author that made them, and no lineage. The turn endpoint saves the user's turn and marks, calls the engine, and saves fCrit's turn and marks. This ticket starts the free turn-endpoint tests with a stand-in model.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] An invited tester can sign in with the link or with the code; an uninvited email is refused with a plain message.
- [ ] Reloading the page keeps the Artefact, its Thread, its turns and its circles.
- [ ] A tester cannot read another tester's Artefacts, Threads, turns or marks (tested).
- [ ] Turn-endpoint tests with a stand-in model cover: a saved turn's tags all resolve to saved marks; new-mark boxes become saved circles; a malformed model reply saves nothing for fCrit's turn and returns a visible error; an unsigned request is refused.
- [ ] Public sign-up is off.
