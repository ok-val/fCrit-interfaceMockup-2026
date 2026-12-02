# 06: Supabase: invite-only sign-in and saving

**What to build:** Invited testers sign in, and their work is saved (ADR 0002, ADR 0003). The owner invites from the Supabase dashboard; testers sign in by email link or the 6-digit code in the same email; anyone not invited is told fCrit is invite-only. Artefacts (with their normalised photo and stored Anatomy), Threads, turns and Artefact Marks are saved, with row-level security so each tester sees only their own. Marks record the image they sit on, the turn and author that made them, and no lineage. The turn endpoint saves the user's turn and marks, calls the engine, and saves fCrit's turn and marks. This ticket starts the free turn-endpoint tests with a stand-in model.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] An invited tester can sign in with the link or with the code; an uninvited email is refused with a plain message.
- [x] Reloading the page keeps the Artefact, its Thread, its turns and its circles.
- [x] A tester cannot read another tester's Artefacts, Threads, turns or marks (tested).
- [x] Turn-endpoint tests with a stand-in model cover: a saved turn's tags all resolve to saved marks; new-mark boxes become saved circles; a malformed model reply saves nothing for fCrit's turn and returns a visible error; an unsigned request is refused.
- [ ] Public sign-up is off.

## Comments

**2026-12-02 (agent):** Built and tested locally. There is no Supabase project yet, so the first and last boxes wait for the owner's setup (below). Both are a dashboard setting plus a check on the real project; the code for them is in place.

- **Schema** (`supabase/migrations/20261202000000_saving.sql`):
  - Tables: Artefacts (with their stored Anatomy), images (the normalised photo, its path and size), Threads, turns and marks.
  - Each row carries its owner. Each child's foreign key includes the owner, so nothing can hang off another tester's row.
  - Row-level security allows select and insert only, so rows are never changed.
  - A mark records its image and its making turn, and takes its author from that turn. It records no lineage.
  - Photos sit in a private `photos` bucket under `<owner id>/`.
  - Four functions run as the signed-in tester:
    - `create_artefact`.
    - `save_turn`: a turn and its marks together or not at all. Every `{<mark id>}` must be a mark on the Artefact, and every new mark must be in the text.
    - `open_thread`.
    - `latest_thread`.
- **Server:**
  - `lib/store.mjs` is the one place that knows those functions. It reaches the database through a small transport: `lib/supabase.mjs` in production, using the public key and the tester's own token, never a service key.
  - `lib/api.mjs` refuses unsigned requests (401).
  - Upload now saves the Artefact and returns its first Thread without the Anatomy.
  - `GET /api/artefact` opens the newest Artefact's Thread.
  - The turn request is now `{ threadId, message, marks }`, where `marks` are the circles first made for that message. The server loads the photo, the Anatomy, every mark and the Thread itself, saves the user's turn, calls the engine, and saves fCrit's turn.
  - Once the user's turn is saved, every answer carries it, errors included.
- **Page:**
  - `auth.js` adds a sign-in dialog. You enter your email and get a link or the 6-digit code; an uninvited email gets a plain invite-only message.
  - Also added, though the ticket didn't ask for it: a Sign out button.
  - `conversation.js` opens the saved Thread on sign-in and on reload.
  - When fCrit's reply fails, the user's turn stays on screen, because it is saved.
- **Tests (39, all passing):**
  - `lib/db.test.mjs` runs the migration in PGlite (real Postgres in WebAssembly), as two testers and as an anonymous visitor, so row-level security is really applied.
  - `lib/api.test.mjs` runs the endpoints on that database with a stand-in model. It covers every case in box 4, plus reload, isolation at the endpoint, and errors after the user's turn is saved.
  - All listed in `docs/test-plan.md`.
- **`npm run dev:offline`** (not asked for, kept for checking later tickets): the whole page with no Supabase project and no model spend.
  - A local Supabase stand-in (`scripts/stand-in-supabase.mjs`) runs the real migration in PGlite.
  - Sign in as ann@example.com or ben@example.com with the code 123456.
- **Checked by the agent in Chrome with `dev:offline`:**
  - An uninvited email gets the invite-only message, a wrong code is refused, and the right code signs in.
  - Upload; send a message with a circle; fCrit's circle appears.
  - A "bad json" reply shows the error and keeps the user's turn.
  - Reload brings back the photo, the three saved turns and both circles.
  - Sign out clears the page. No console errors.
  - The circle was placed into the message by script: the automated drag kept panning the canvas instead. Dragging itself is unchanged from ticket 05.

**To set up Supabase (owner):**

1. Create a project at supabase.com.
2. Apply the schema. Either paste `supabase/migrations/20261202000000_saving.sql` into the SQL Editor and run it, or run `npx supabase link --project-ref <ref>` then `npx supabase db push`.
3. Authentication → Sign In / Providers: turn off "Allow new users to sign up" (box 5), and keep Email on. Set the email OTP length to 6.
4. Authentication → Emails → Templates:
   - Magic Link: paste `supabase/templates/magic_link.html`. It carries both the link and `{{ .Token }}`, the code.
   - Invite user: paste `supabase/templates/invite.html`.
5. Authentication → URL Configuration:
   - Site URL: the Vercel production URL.
   - Redirect URLs: add `http://localhost:5173`, plus preview URLs if you want sign-in there.
6. Copy the Project URL and the anon (or publishable) key. Put them in Vercel's environment variables as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and in `.env` locally. Then redeploy: the page gets them at build time.
7. Invite testers: Authentication → Users → Invite user.
8. Check boxes 1 and 5 on the real project:
   - Sign in by the link, and again by the code.
   - Try an email that wasn't invited.
   - Upload, talk, reload.

`npm run dev:stand-in` does this for free. The deployed site, or `npm run dev`, costs what ticket 05 measured: about $0.03 an upload plus about $0.014 a turn.

`supabase/config.jsonc` (from `supabase init`) holds the same settings for a local stack (`npx supabase start`, which needs Docker). Don't `supabase config push` it: that would copy its localhost URLs over the hosted project's.

**Limits to know:**

- **Failed replies:** after one, the user's turn stays and fCrit's is missing. The Thread can then hold two user turns in a row, which fCrit sees. There's no retry button; the tester just writes again.
- **Direct API access:** a tester with their own session can call Supabase's API directly. They could read their own Artefacts' Anatomy, or add odd rows, such as a turn marked as fCrit's, but only in their own work. Row-level security stops anything wider. For ticket 07, this means a tester could only use up their own daily count. Closing it means `security definer` functions and no table grants.
- **Orphan photos:** if saving the Artefact fails after the photo upload, the photo stays in storage.
- **Two sends at once:** if the same Thread got two at the same moment, the second would fail (500) on the turn number. The page sends one at a time.
- **Invite email:** it carries only the link. If a mail scanner uses it up, the tester asks for a sign-in email on the page, which has the code.
- **Reload:** it opens the newest Artefact. The list of Artefacts is ticket 08.
- **Not verified yet:** the Supabase transport against a real project. It was checked only against the local stand-in.
