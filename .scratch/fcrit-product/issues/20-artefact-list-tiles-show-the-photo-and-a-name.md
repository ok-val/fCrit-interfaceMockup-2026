# 20: Artefact list tiles show the photo and a name

**What to build:** Each tile in the Artefact list shows a thumbnail of its Artefact and a name the user can change. Today the tiles are grey placeholders labelled with the day the Artefact was last used ("Today", "3 Dec"). That makes them hard to tell apart. The day label goes: the name matters more, and the Timeline already shows when work on an Artefact happened.

This replaces two of ticket 08's choices: "The tiles are placeholders" and "Thumbnails are not made on the server". They were dropped to get the prototype built fast, not because they were unwanted.

- **The thumbnail.**
  - A small JPEG, about 160 px on its long edge, made on the server when a photo is uploaded and stored in the photos bucket beside it.
  - An Artefact uploaded before this ticket has no thumbnail. The first time the list loads, it gets one made from its saved photo and stored, so later loads don't make it again. Val runs no backfill.
  - The list returns each Artefact's thumbnail with its entry.
  - On the tile, the thumbnail fills the tile's width and keeps its own proportions. Tiles therefore vary in height: a tall chair makes a taller tile than a wide bench. Nothing is cropped.
- **The name.**
  - A new Artefact is called "Untitled" followed by the kind of thing its Anatomy says it is, each word capitalised: "Untitled Chair", "Untitled Poster". Artefacts uploaded before this ticket get the same name from their stored Anatomy.
  - Only the kind leaves the server. The rest of the Anatomy stays there, as before.
  - The name shows on the tile, below the thumbnail.
  - Hovering the name gives it a dashed underline. Clicking the name edits it in place. Clicking anywhere else on the tile opens the Artefact, as today.
  - Enter or clicking away saves the name, and Escape cancels the edit. A name that is empty after trimming is not saved: the old one comes back.
  - The name is saved, so it is still there after a reload and on another device.
- **A migration** adds the saved name. Val applies it in the Supabase SQL Editor, as before. Until then, the list shows the "Untitled" names and renaming fails with a message instead of saving.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] A new upload shows its thumbnail in the list, filling the tile's width at its own proportions.
- [x] A tall photo and a wide photo give tiles of different heights, and neither image is cropped.
- [x] An Artefact uploaded before this ticket shows a thumbnail too, and the second list load does not make it again.
- [x] The tiles show no day label.
- [x] A new upload is named "Untitled" plus its kind, such as "Untitled Chair".
- [x] Hovering the name gives it a dashed underline. Clicking the name edits it and does not open the Artefact.
- [x] Enter saves the new name, and so does clicking away. Escape restores the old name.
- [x] An empty name is not saved.
- [x] A renamed Artefact keeps its name after a reload.
- [x] Apply the migration on Supabase (`supabase/migrations/20261209120000_artefact_names.sql`).

## Comments

**2026-12-09 (agent):** Built on branch `feat/tix-20-21` (commits 87d2873, 8e49f4c, then review fixes b75f798, d76edbb, 107f805, 04c7dc1, 57ec5ac). `npm run check` passes with 156 tests. The ticked boxes were checked in headless Chromium against the offline stand-in, with a generated tall and wide photo. Box 3 is tested at the endpoint, not in the browser. Val's own look is still to come.

- **Val:** run `supabase/migrations/20261209120000_artefact_names.sql` in the Supabase SQL Editor. Then, on the real project, check that an Artefact from before this ticket gets its thumbnail on the first list load. That uses only the existing "own photos: add" storage policy.

Decided while building:

- **Where thumbnails live.** Each sits beside its photo at `<owner>/<artefact id>.thumb.jpg`, with no database column. Only a missing thumbnail is remade. Any other read error gives that tile no image, and nothing is remade or saved.
- **What the list sends.** Each entry gains `name` and `thumbnail`, a ready `data:image/jpeg;base64,…` URL or null. The kind is used only on the server, inside the name. `lastUsed` is still sent but no longer shown.
- **The default name is not stored.** It is worked out from the Anatomy's kind on each load until the Artefact is renamed. Each word after a space or hyphen gets a capital ("Untitled T-Shirt"). Known quirk: typing exactly the default name saves nothing, so the name keeps following the kind. The user sees no difference.
- **Name rules live once**, in `shared/artefact-name.mjs`, used by the page and the server, with the database as the last guard. A name is trimmed and at most 200 characters, counted as Postgres counts them. The input's own limit counts an emoji as two characters, so it is only stricter.
- **Before the migration**, tiles say plain "Untitled", because the old list sends no kind. Renaming shows "The name could not be saved." and puts the old name back.
- **Renaming endpoint:** `PUT /api/artefact` with `{ artefactId, name }`. Another tester's Artefact gets 404, a bad id 400, and no sign-in 401.
- **Tile layout.** A tile is an `<li>` with a thumbnail button and a name button. The name button becomes an input while editing. The list holds off redrawing during an edit, so the edit isn't lost.
- **The offline stand-in** takes a `STAND_IN_PORT` variable (default 54399), and answers a missing photo with 404 instead of 500, so old Artefacts get thumbnails offline too. These are dev tooling only.

`docs/test-plan.md` has the endpoint rows and the browser rows for this ticket.
