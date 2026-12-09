# 21: Panning stops at the grid's edge

**What to build:** The user can't drag the Insight Canvas past the end of its grid. Today the grid is a fixed 3000 × 3000 px square, but panning has no limit. A user can drag it until it is off screen and be left looking at blank space with no idea where the Artefact went.

- **The limit.** Dragging stops when one of the grid's edges reaches the same edge of the canvas, on all four sides, so the grid never ends in open view. The limit is the canvas's own edges, not the space the rail and the expanded Thread leave free. The grid can run on under those panels.
- **Resizing.** When the window is resized, the limit is applied again. If the canvas has grown past an edge, the grid moves back so the gap closes.
- **Dragging feels the same up to the edge.** At the limit the grid stops: no bounce, and no sticking when the drag turns back.
- **Opening an Artefact** places it as it does today. The limit doesn't move it.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Dragging the canvas as far as it goes, right, left, up and down, stops with the grid's edge at the canvas edge each time.
- [x] Dragging back the other way moves the grid at once, without any dead distance first.
- [x] Resizing the window while panned to an edge leaves no blank space.
- [x] Opening an Artefact still places it as before.
- [x] Ordinary dragging in the middle of the grid feels unchanged.

## Comments

**2026-12-09 (agent):** Built on branch `feat/tix-20-21` (commit 85e8da1, renamed in 5fae222). The limit is a pure function, `panBy` in `client/pan-limit.mjs`, with unit tests in `client/pan-limit.test.mjs`. The boxes were checked in headless Chromium against the offline stand-in at 1200×800: each edge stopped with a 0 px gap, a 10 px turn back moved 10 px, a resize at the bottom-right corner left no gap, and opening an Artefact didn't move the grid. "Feels unchanged" is only measured: a 37, −23 drag moved the grid exactly 37, −23. Val's own look by hand, mouse and trackpad, is still to come.

Decided while building:

- **Steps, not distance from the start.** A drag moves the grid by the pointer's step since the last move, not by its distance from where the drag began. This is what removes the dead distance when turning back.
- **Any change to the viewport's size counts as a resize.** A `ResizeObserver` on `.viewport` applies the limit again, so folding the Timeline while panned to the bottom edge also closes the gap. The grid, and the Artefact with it, moves by the gap.
- **The limit also applies at page load.** On ordinary screens this changes nothing. On a viewport taller than about 1900 px, the grid's resting place (`top: 400px − 1500px`) would leave a gap, so the grid moves on load. That shifts where an Artefact opens there, which is the price of no blank space.
- **A viewport bigger than the 3000 px grid** centres the grid on that axis, and it can't be panned that way. The rule "the grid never ends in open view" can't hold there.

`docs/test-plan.md` has the unit-test line and the browser rows for this ticket.
