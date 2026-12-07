# 12: Timeline

**What to build:** An optional filter over the Insight Canvas by time: a window from a start day to an end day. It is a calendar strip along the bottom of the canvas, with a bar for each day with activity, taller the more was done (turns, plus Insights kept). The designer clicks a month to see just that month, drags across any stretch, or drags the window's edges; the window settles on days with activity. Months with activity get full width and each run of empty months is squeezed to one narrow gap, so a session months ago is one step away. "Show everything" leaves the Timeline. It is never needed to find or continue a Thread.

The canvas shows only what was made or returned to in the window:

- **Circles:** drawn in the window, or pointed at again in it (a Mark Reference).
- **Threads:** any with a turn in the window.
- **Insights:** only those kept in the window. Keeping counts as returning, so each brings its Thread and its turn's circles with it.

Everything else is hidden, not faded. A collapsed bubble lists only the Insights kept in the window. An opened Thread always shows its whole conversation, and hovering its words briefly shows any hidden circles they are about.

The window changes only the designer's view: the Canvas Snapshot still carries every circle. Adding anything (sending a turn, keeping an Insight, starting a Thread) returns to showing everything.

**Prototype:** `prototype-timeline.html` on the branch `prototype/timeline`. Variant B (the calendar strip) was chosen over a two-handle slider (A) and a day list (C), because its bars show where the work happened. The prototype doesn't have draggable edges or squeezed gaps. It is throwaway: rewrite it, don't copy it.

**Blocked by:** 10, 11

**Status:** ready-for-agent

- [x] The bars are exactly the days with activity, and a taller bar means more was done.
- [x] Clicking a month, dragging across a stretch and dragging an edge each set the window.
- [x] Each run of empty months is one narrow gap.
- [x] A window shows exactly the circles, Threads and Insights made or returned to in it, including a circle only pointed at again, and a Thread and circles whose only activity in it is an Insight being kept.
- [x] A window starting on the first day shows the canvas as it stood at the end day.
- [x] A collapsed bubble lists only the window's Insights; an opened Thread shows its whole conversation, and hovering its words shows hidden circles.
- [x] fCrit sees every circle, whatever the window.
- [x] Sending a turn, keeping an Insight or starting a Thread returns to showing everything.
- [x] The canvas shows everything when the Timeline is not in use.
- [x] Threads can be continued without touching the Timeline.

- [x] Apply the migration on Supabase (`supabase/migrations/20261207200000_timeline.sql`).

## Comments

**2026-12-07 (agent):** Built. The choices made:

- **A circle not yet sent is always shown,** whatever the window.
- **A window that takes in every day with activity is the same as showing everything.** So with activity in only one month, clicking that month changes nothing.
- **A Thread with no turns yet is hidden in any window.**
- **The arrow keys move a focused edge** by one day with activity.
- **Days are in the designer's own time.**

What changed:

- **Server:** each turn now says when it was said, through a migration. fCrit's instructions are unchanged, so no paid run was needed.
- **Page:** `timeline.js` (the strip) and `timeline-window.js` (what a window shows).

**To do (Val):** paste the migration into the Supabase SQL Editor and run it once. Until then the Timeline doesn't appear, and the rest works as before.
