# Supabase for sign-in, data and artefact photos

fCrit uses Supabase for three things: authentication, Postgres (Artefacts, Threads, turns, marks, Insights) and storage for uploaded artefact photos. The Vercel functions in this repo call it. One service covers all three, the team already knows it from the n8n version, and row-level security enforces at the database that each designer sees only their own Artefacts. Vercel's add-ons (Neon, Blob, plus a separate auth provider) were the alternative, but they meant stitching three vendors together.
