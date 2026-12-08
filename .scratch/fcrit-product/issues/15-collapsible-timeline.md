# 15: A collapsible Timeline, "Today only", and what coming back shows

**What to build:** Three changes to the Timeline, so it takes less of the Insight Canvas and gives a useful view on arrival.

- **Collapsible.** The calendar strip folds down to a thin bar and opens again. Collapsing never changes the window. The bar always says which window is in force ("Last 2 sittings", "Today only", "12–14 Nov", or everything) and carries "Show everything" and "Today only", so the canvas is never filtered without saying so.
- **"Today only".** Sets the window to today. If nothing has been done today, the canvas shows the bare Artefact. A Thread started in it is shown before its first turn (today a Thread with no turns is hidden in every window).
- **Adding something keeps a window that takes in today.** Sending a turn, keeping an Insight or starting a Thread returns to showing everything only when the window doesn't take in today.
- **Coming back** to an Artefact starts with the Timeline collapsed and the window on the last two sittings through today. A sitting is a day with activity, so the window runs from the second most recent one before today. An Artefact with one or two sittings shows everything. Neither the window nor whether the strip was open is remembered from the last visit.

The rest is unchanged: what a window shows, older work joining the view when it is returned to, an expanded Thread showing its whole conversation, and fCrit seeing every circle whatever the window.

**Blocked by:** 12, 14

**Status:** ready-for-agent

- [x] The Timeline collapses to a thin bar and opens again, and the window is the same before and after.
- [x] The bar names the window in force, in both states.
- [x] "Today only" with nothing done today shows the bare Artefact. A Thread started then is shown, and a turn sent in it stays in view with the window still on.
- [x] In a window that ends before today, sending a turn, keeping an Insight or starting a Thread returns to showing everything.
- [x] Coming back to an Artefact with three or more sittings shows the last two and today, with the bar saying "Last 2 sittings". With one or two sittings it shows everything.
- [x] A turn sent on arrival, in the "Last 2 sittings" window, stays in view with the window still on.
- [x] "Show everything" is one press away in every state.
- [x] fCrit sees every circle, whatever the window.

## Comments

**2026-12-07 (agent):** Settled with Val in a grilling session. What was weighed for coming back:

- **Showing everything** keeps the whole shared understanding in view, but can be a lot on an Artefact with a long history.
- **Showing only the last sitting, or only today,** hides most of the tester's work.
- **The last two sittings** was Val's middle: enough recent material to start from. The cost is that an older Thread is hidden on arrival and takes one press on "Show everything" to reach, so the glossary no longer says the Timeline is never needed to find a Thread. Watch for testers asking where their earlier words went.

**2026-12-07 (agent):** Built, in commits 544b904 and ded0166. Checked in the browser with `npm run dev:offline`, with turns moved to earlier days in the page to make several sittings. Choices made on the way:

- **The window's rules are in `timeline-window.mjs` and tested in `npm test`** (`timeline-window.test.mjs`).
- **A range is written with the days' own labels,** "12 Nov – 14 Nov", not "12–14 Nov".
- **"Today only" and "Show everything" are greyed out, not hidden, when already in force,** so the bar doesn't shift.
- **A window that takes in every day with activity is still the same as everything** (ticket 12). So on an Artefact whose only sitting is today, "Today only" changes nothing and the bar says "Everything".
- **A window that ends today reaches the strip's right edge.** Moving its start keeps it ending today; moving its end brings it back to a day with activity. "Today only" with nothing done today has no band.
- **A Thread being written in is in view whatever the window:** the expanded one, and one with an unsent message. This covers "New Thread" giving back an empty Thread started on an earlier day.
- **The Timeline stays hidden on an Artefact with nothing said or kept yet,** as before.
- **The tutorial has a fourth step on the Timeline,** and waits for sign-in instead of covering it.
