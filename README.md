# fCrit-interfaceMockup-2026

## Running it

- `npm run dev:stand-in`: the whole app locally with a free stand-in model (no API key, no cost).
- `npm run dev`: the whole app locally with the real model; needs `ANTHROPIC_API_KEY` in `.env`. Each upload costs about $0.03 and each turn about $0.014.
- `npm run check`: build and tests (the pre-commit hook runs it).

On Vercel the page is built by Vite and the two functions in `api/` (`/api/artefact`, `/api/turn`) call the model. Set `ANTHROPIC_API_KEY` in the Vercel project's environment variables; the key is read only by the functions and never reaches the page.
