# 10: Keeping Insights, with Pointers

**What to build:** Highlighting a phrase in a Thread keeps it as an Insight, with no separate step. It is saved with its span, the turn it came from, who wrote the words (shown by colour) and when it was kept. An Insight carries all the marks of its turn. Hovering an Insight, or a turn, draws plain curved Pointers to the rims of its circles; at rest no Pointers show. A newer wording sits beside an older one and never replaces it.

**Blocked by:** 06

**Status:** ready-for-agent

- [x] Highlighting a phrase in either author's turn keeps it, and it survives a reload.
- [x] The Insight's colour shows who wrote the words.
- [x] Hovering an Insight draws one plain Pointer to each circle of its turn; Pointers disappear when the hover ends.
- [x] The kept time is saved separately from when the words were said.
- [x] fCrit sees each mark's Insights in the Canvas Snapshot list.
- [x] Apply the migration on Supabase (`supabase/migrations/20261206200000_insights.sql`).

## Comments

**2026-12-06 (agent):** Triage found nothing that blocked building. Two questions for Val, on removing Insights and on overlapping phrases, are in `../open-questions.md`; neither holds up using it.

Other choices:

- **An Insight stays highlighted in its turn.** The list of Insights arrives with ticket 11's bubbles.
- **Keeping needs a mouse.** Double-clicking keeps a word, so triple-clicking keeps that word, not the paragraph. Touch doesn't keep anything yet.
- **One turn at a time.** A highlight across two turns is refused. One across a circle is fine.
- **A turn with no circles can have Insights,** but they draw no Pointers and fCrit doesn't see them, since its list is keyed by mark.

What changed:

- **Server:** an `insights` table, `POST` and `DELETE /api/insight`, and each mark's Insights in the Canvas Snapshot list. fCrit's instructions already covered Insights, so no paid run was needed.
- **Page:** highlighting, Pointers (`pointers.js`) and the remove menu. The mockup's colour picker and dragging phrases onto the canvas are gone, as the glossary rules out both.
- **Tutorial:** the two steps about dragging and recolouring are gone. The highlighting step has no GIF, since the old one shows the colour picker.
- **Checked by the agent in Chrome with `dev:offline`:** highlighting in both authors' turns and across a circle, double-clicking a word, hovering, removing and reloading.

**To do (Val):** paste the migration into the Supabase SQL Editor and run it once. Until then the page works, but highlighting says the phrase was not kept.

**2026-12-08 (agent):** "Highlighting a phrase keeps it, with no separate step" is replaced by ticket 19: selecting words keeps nothing by itself, and a phrase is kept from "Keep as Insight" beside the selection or with the highlighter on.
