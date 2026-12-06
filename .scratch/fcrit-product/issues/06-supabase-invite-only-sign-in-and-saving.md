# 06: Supabase: invite-only sign-in and saving

**What to build:** Invited testers sign in, and their work is saved (ADR 0002, ADR 0003). The owner invites from the Supabase dashboard; testers sign in by email link or the 6-digit code in the same email; anyone not invited is told fCrit is invite-only. Artefacts (with their normalised photo and stored Anatomy), Threads, turns and Artefact Marks are saved, with row-level security so each tester sees only their own. Marks record the image they sit on, the turn and author that made them, and no lineage. The turn endpoint saves the user's turn and marks, calls the engine, and saves fCrit's turn and marks. This ticket starts the free turn-endpoint tests with a stand-in model.

**Blocked by:** 05

**Status:** ready-for-agent

- [x] An invited tester can sign in with the link or with the code; an uninvited email is refused with a plain message.
- [x] Reloading the page keeps the Artefact, its Thread, its turns and its circles.
- [x] A tester cannot read another tester's Artefacts, Threads, turns or marks (tested).
- [x] Turn-endpoint tests with a stand-in model cover: a saved turn's tags all resolve to saved marks; new-mark boxes become saved circles; a malformed model reply saves nothing for fCrit's turn and returns a visible error; an unsigned request is refused.
- [x] Public sign-up is off.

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

**2026-12-06 (agent, with the owner):** The owner set up the hosted Supabase project, steps 1 to 6. No keys are in the repo: the publishable key and URL are in `.env` (gitignored) and in Vercel, and the Resend API key is only in the Supabase dashboard. Boxes 1 and 5 are not checked yet. Where the setup differed from the list above:

- **Step 1, project:** region East US (North Virginia), next to Vercel's default function region (`iad1`), because each turn makes several database calls. Free plan; it pauses after about a week idle. The GitHub integration is left off, so migrations are applied by hand. Reconsider when ticket 07 adds a second migration.
- **Step 2, schema:** pasted into the SQL Editor and run once. The editor runs it as one transaction, and a second run would stop at "already exists".
- **New step, custom SMTP (needed before step 4):** Supabase's built-in sender won't take custom templates, so without it the sign-in email has no code. It also only emails members of the Supabase organisation, and sends only 2 emails an hour. This contradicts ADR 0003, which says the built-in sender is enough for a handful of testers. Set up with Resend:
  - Sending domain `mail.valnguyen.com`, a subdomain, so the main domain's email forwarding (Namecheap DNS) is untouched. Records added: DKIM TXT `resend._domainkey.mail`, CNAMEs `send.mail` and `rsend.mail` (SPF and bounces), and DMARC `v=DMARC1; p=none;` on `_dmarc`. All verified in public DNS.
  - Supabase SMTP: `smtp.resend.com`, port 465, user `resend`, password a Resend key with sending access to that domain only. Sender `fCrit <signin@mail.valnguyen.com>`. The email limit is now 30 an hour (Authentication → Rate Limits).
- **Step 4, templates:** both pasted. The owner rewrote the Magic Link template's last paragraph, dropping the mail-scanner sentence, in the dashboard and in `supabase/templates/magic_link.html`. Keep the two the same. The new wording still suggests the code works after the link has been used on another device; the code-after-link check below settles whether that's true.
- **Step 5, URLs:** Site URL `https://fcrit-interface-design-2026.vercel.app` (no trailing slash). Redirect URLs: `http://localhost:5173` only. If Vite moves to 5174, links go to the Site URL. Previews are left out. Never add a `*.vercel.app` wildcard: anyone can own a matching site. A safe preview pattern ends in the team name.
- **Step 6, keys:** the publishable key (`sb_publishable_…`) goes in `VITE_SUPABASE_ANON_KEY`, which supabase-js 2.120 accepts. It's set in Vercel for Production, and the project was redeployed.
- **Production still serves the old mockup.** Vercel builds production from `origin/main` (`3dbff8b`), and this branch isn't pushed. The redeployed site has no sign-in and `/api/*` returns 404. The owner is merging other tickets first. Until then, check boxes 1 and 5 locally with `npm run dev:stand-in` against the real project. Invite links go to the Site URL, so accepting one lands on the mockup, not signed in. The account is still confirmed. Don't invite real testers until production runs this code.

Added to the box 1 check:

- **Code after link:** sign in by the link, then try the code from the same email. The link and code are probably one token, so the code likely fails. If it does, the "code still works after a mail scanner" claim is wrong: remove it from ADR 0003 and the comment at the top of `auth.js`.
- **Invite never clicked:** invite a second address, don't click the invite, then ask for a sign-in email on the page. If the "Confirm signup" template arrives instead of Magic Link (no code, not branded), paste the Magic Link template into Confirm signup too.
- **Used link:** a link that's already used lands on the page with the error in the URL. `auth.js` doesn't read it, so the tester sees the sign-in dialog with no explanation. They can recover by asking for a new email.
- **Invite expiry:** the invite link expires with the email OTP setting (1 hour), so send invites when testers are ready.

Remaining owner steps: 7, invite yourself, then 8, check boxes 1 and 5 with the checks above.

**2026-12-06 (agent):** Boxes 1 and 5 were checked by the owner on the real Supabase project, locally with `npm run dev:stand-in`. All boxes are ticked; 07 is unblocked.

- **Box 1:**
  - The invite link confirmed the owner's account. It landed on the old mockup at the Site URL, and a second click got `otp_expired`, as a used link should.
  - Sign-in by link and by code both work.
  - The code from an email whose link was already used is refused, so the link and the code are one token.
  - An uninvited email gets the invite-only message.
- **Box 5:** the project's public auth settings (`/auth/v1/settings`) report `disable_signup: true`, with email sign-in on.
- **Follow-ups, not done here:**
  - The code doesn't survive a used link, so these are wrong:
    - The mail-scanner reason in ADR 0003.
    - The comment at the top of `auth.js`.
    - The Magic Link template's last sentence, in the repo and in the dashboard.
  - The invite-never-clicked check is still open. Do it before inviting real testers.
  - Production runs this code only once the branch is merged to `main`. Until then, don't invite testers.
