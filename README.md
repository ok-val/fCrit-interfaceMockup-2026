# fCrit-interfaceMockup-2026

## Running it

- `npm run dev:offline`: the whole app locally with no Supabase project and a free stand-in model. Sign in as ann@example.com with the code 123456. Nothing is kept after it stops.
- `npm run dev:stand-in`: the whole app locally with the free stand-in model (no API key, no cost), signing in to the Supabase project in `.env`.
- `npm run dev`: the whole app locally with the real model; needs `ANTHROPIC_API_KEY` in `.env`. Each upload costs about $0.03 and each turn about $0.014.
- `npm run check`: build and tests (the pre-commit hook runs it).

On Vercel the page is built by Vite. The functions in `api/` (`/api/artefact`, `/api/artefacts`, `/api/turn`, `/api/thread`, `/api/insight`) call the model and save to Supabase. Set these in the Vercel project's environment variables, and in `.env` locally:

- `ANTHROPIC_API_KEY`: read only by the functions. It never reaches the page.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`: the Supabase project's URL and public key (the anon key, or the newer publishable key). Both are public. The page uses them to sign in, and the functions use them with the tester's own session, so row-level security applies to the functions too. No service key is used anywhere.

## Where things are

Code is filed by where it runs:

- `client/`: runs in the browser. `index.html` at the root loads it.
- `server/`: runs in the functions. Each file in `api/` is a route that hands over to `server/http.mjs`.
- `scripts/`: runs only on a developer's machine: the paid model checks, the offline stand-in, and the helpers only they use (`scripts/lib/`).
- `shared/` (when it has something in it): imported by both the browser and the functions.

Tests sit beside the code they test (`*.test.mjs`).

## Supabase

The schema, row-level security and the photos bucket are in `supabase/migrations/`. `supabase/config.jsonc` and `supabase/templates/` set up the local stack (`npx supabase start`, which needs Docker) with the sign-in settings the hosted project needs as well: public sign-up off, and a sign-in email that carries both the link and the 6-digit code. Setting up the hosted project is listed in ticket 06's comments (`.scratch/fcrit-product/issues/06-supabase-invite-only-sign-in-and-saving.md`).
