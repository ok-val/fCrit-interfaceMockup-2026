# 11: Thread bubbles

**What to build:** Several Threads per Artefact, each shown on the Insight Canvas as a draggable bubble. A collapsed bubble shows its Insights as a list; hovering an Insight in it draws Pointers. Expanding it shows the turns, and hovering a turn draws Pointers to the circles it made or referenced. A tester can start a new Thread or continue any existing one.

**Blocked by:** 10

**Status:** ready-for-agent

- [x] A tester can start a second Thread on the same Artefact.
- [x] Bubbles can be dragged, and their positions survive a reload.
- [x] A collapsed bubble lists its Insights; an expanded bubble shows its turns.
- [x] Hovering in either state draws the right Pointers.
- [x] Apply the migration on Supabase (`supabase/migrations/20261207120000_threads.sql`).

## Comments

**2026-12-07 (agent):** Triage found nothing that blocked building. The choices made:

- **The conversation stays on the left.** It holds one Thread at a time. "Continue" on a bubble opens that Thread there, and the open one's bubble says "Open". An unsent message and its circles carry over when switching.
- **"New Thread" reuses an empty Thread** instead of adding another.
- **Coming back opens the Thread last talked in or started.** Which Artefact opens still depends only on turns and uploads (ticket 08), so starting a Thread without writing in it doesn't bring an older Artefact to the front.
- **Undragged bubbles stand in a column to the right of the photo.** Whether a bubble is expanded isn't saved.
- **An expanded bubble works like the conversation:** highlighting keeps a phrase, and its circles can be dragged into the message.
- **While circling, bubbles fade** so the photo can be reached through them.

What changed:

- **Server:** `POST` and `PUT /api/thread`, and a migration for bubble positions. fCrit's instructions are unchanged, so no paid run was needed.
- **Page:** `bubbles.js`. Pointers now leave from whichever side of the words faces the circle.
- **Checked by the agent in Chrome with `dev:offline`:** starting, switching, dragging, reloading, hovering in both states, and highlighting in a bubble.

**To do (Val):** paste the migration into the Supabase SQL Editor and run it once. Until then the page shows one Thread, and starting another or saving a bubble's position gives an error.
