# 08: Coming back: the Artefact list and continuing a Thread

**What to build:** A tester who signs in later sees their Artefacts, opens one, and continues a Thread exactly where it stopped, even months later. fCrit picks up with the same part names, because the Anatomy is stored, and sees the whole Insight Canvas through the Canvas Snapshot.

**Blocked by:** 06

**Status:** resolved

- [x] After signing in, a tester sees a list of their own Artefacts and can upload a new one.
- [x] Opening an Artefact shows its circles and its Thread.
- [x] A new message continues the Thread, and fCrit's turn takes the earlier turns into account.
- [x] Apply the migration on Supabase (`supabase/migrations/20261206120000_artefact_list.sql`).

## Comments

**2026-12-06 (agent):** Triage before building. One open question:

- **What sign-in shows.** Today, sign-in and reload open the newest Artefact straight away. The agent recommends keeping that and adding a shelf: a row of thumbnails across the top of the Insight Canvas, always visible, with the open Artefact highlighted and an upload button at the end. The tester sees the list and is back at work in one step. The alternative is a list page first, with nothing open until the tester picks one. That reads the ticket's wording literally, but adds a click to every return.

What the agent will do unless Val says otherwise:

- **"Newest" means most recently used:** the Artefact with the latest turn, or the latest upload if it has no turns. The shelf is ordered the same way. Each thumbnail is labelled with the day it was last used ("Today", "3 Dec"). There is no name from the Anatomy, because the Anatomy stays on the server.
- **Thumbnails are made on the server** from the saved photos, about 160 px, each time the list loads. That's one photo download per Artefact, which is fine for a handful of testers, and needs no stored thumbnails.
- **Opening an Artefact opens its Thread 1,** its only Thread until ticket 11 adds more.
- **A third migration:** `list_artefacts()`, plus `latest_thread()` reordered by last use. Val applies it in the SQL Editor, as before. Until then, sign-in fails (500).
- **Endpoints:** `GET /api/artefacts` for the shelf, and `GET /api/artefact?thread=<id>` to open one.
- **Box 3 is already true** of the turn endpoint, which loads the whole Thread for fCrit. A new test covers continuing an older Artefact, not just the newest.

**2026-12-06 (agent):** Built. Val's choices change the plan above in four ways:

- The Artefact list is collapsible.
- There is no upload tile: the upload button stays where it was.
- The tiles are placeholders.
- Thumbnails are not made on the server.

Box 3 is ticked. Boxes 1 and 2 are tested at the endpoints, but the page itself hasn't been checked in a browser: the Chrome extension wasn't connected.

- **Migration:** `supabase/migrations/20261206120000_artefact_list.sql` adds `list_artefacts()` and changes `latest_thread()` to pick the most recently used Artefact: the one with the latest turn, or the latest upload if it has no turns. It also adds an index on turns by Thread and time.
- **Endpoints:**
  - `GET /api/artefacts` lists the tester's Artefacts, most recently used first. Each entry has its Artefact id, its Thread 1's id and when it was last used.
  - `GET /api/artefact?thread=<id>` opens one, without the Anatomy. Another tester's Thread gets 404, and an id that isn't one gets 400.
  - `GET /api/artefact` with no id still opens the most recently used Artefact on sign-in.
- **Page:**
  - The Artefact list sits across the top of the Insight Canvas, above the upload button, with a "Your Artefacts" toggle that collapses it.
  - Each tile is a plain placeholder labelled with the day it was last used ("Today", "Yesterday", "3 Dec"), and the open Artefact's tile is outlined.
  - Clicking a tile opens that Artefact's circles and Thread. The list reloads after an upload, an open, and every saved turn.
  - The collapsed state isn't remembered across reloads.
- **A click that waits:** a tile click is refused, with a status line saying why, while fCrit is answering or while the message box holds an unsent message. Opening another Artefact would otherwise clear the box. A circle drawn but not yet in the message is still cleared without a warning.
- **Tests:** five new tests in `lib/api.test.mjs`:
  - The list holds only the tester's own Artefacts, most recently used first.
  - A new tester's list is empty.
  - Opening an older Artefact shows its turns and circles, and a new message continues it: fCrit sees the earlier turns, and the Artefact moves to the top of the list.
  - Sign-in opens the most recently used Artefact, not the newest upload.
  - Another tester's Thread, a bad id, and an unsigned request are refused.

  All 56 tests pass. The routes were also checked end to end against `dev:offline` by script: upload two, take a turn on the older one, list, open it, and check the reorder.
- **Not in the glossary:** "Artefact list" is the name used in the code and the test plan. Add it to `GLOSSARY.md` if it should be a domain term.

**To do (Val):**

1. Paste the migration into the Supabase SQL Editor and run it once. Until then, the list fails (500) on the real project. Sign-in still opens the newest upload, through the old `latest_thread()`.
2. Check boxes 1 and 2 in the browser with `npm run dev:offline`:
   - Sign in as ann@example.com with code 123456.
   - Upload two photos.
   - Talk on the first one, switch between them, collapse the list, and reload.

**2026-12-06 (agent):** Val checked boxes 1 and 2 in the browser. Uploads work, and each Artefact's conversation is kept when switching between two of them. All boxes are ticked, and the ticket is done.

**2026-12-09 (agent):** "The tiles are placeholders" and "Thumbnails are not made on the server" are replaced by ticket 20: each tile shows a stored thumbnail and a name the user can change. Its day label goes.
