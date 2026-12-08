# 14: Threads live in their bubbles

**What to build:** Remove the conversation panel on the left, so the Insight Canvas takes the whole screen and a Thread is read and written only in its bubble. Today the open Thread appears twice: in the panel, and as a bubble that can be expanded to show the same turns.

Expanding a bubble makes it tall enough to read the conversation and write the next message. The expanded Thread belongs to the screen, not the canvas: it stays put while the canvas pans behind it. One Thread is expanded at a time.

- **Where it sits:** one shared place on the screen, starting at the right edge, from below the top controls to just above the Timeline. It can be dragged by its title bar, and the next Thread to be expanded appears where it was left. Its collapsed bubble's resting place on the canvas doesn't change, and a dashed outline marks it while the Thread is expanded.
- **Collapsing:** pressing "Collapse", pressing the canvas, or expanding another Thread sends it back to its resting place. Panning, circling and dragging a circle are not a press.
- **Coming back:** every Thread is collapsed, and the one last talked in carries a "last talked in" note. Only an Artefact with nothing said yet starts with its Thread expanded.
- **Marking:** the circle button is in the expanded Thread's message box, so a circle can be drawn, or dragged into a message, only while a Thread is expanded (see **Artefact Mark** in `GLOSSARY.md`). A new circle stays on the photo as a faint draft until it is dragged into the message, as today.
- **Drafts:** each Thread keeps its own unsent message, with its circles and any circle drawn but not yet dragged in. On collapse the draft is put away and its circles leave the photo; on expanding again it comes back as it was. A collapsed bubble with a draft says "unsent message". A draft no longer carries over to another Thread. Drafts are kept in this browser, survive a reload, are never sent to the server, and are cleared on sign-out.
- **What moves:** the logo and tutorial button go to the top-left of the canvas, with the existing controls and the status line. The tutorial's steps are rewritten, since they describe the panel.

An expanded Thread works as the panel does now: highlighting keeps a phrase, hovering a turn draws Pointers, and circles in sent turns can be dragged into the message. On a narrow window the expanded Thread may cover the default column of collapsed bubbles; that is accepted for now.

**Prototype:** `.scratch/fcrit-product/prototypes/thread-bubble.html` (double-click to open). It asked what pressing the canvas should do to the expanded Thread. Variant C (it collapses) was chosen over A (stays until "Collapse") and B (shrinks to a strip in place), because it makes the canvas respond to a press. The prototype puts a new circle straight into the message and keeps one draft for all Threads; neither is wanted. It is throwaway: rewrite it, don't copy it.

**Blocked by:** 11, 12

**Status:** ready-for-agent

- [x] The left panel is gone, and the Insight Canvas fills the screen.
- [x] Expanding a bubble shows the whole conversation and a message box, and a message sent from it gets fCrit's reply there.
- [x] The expanded Thread stays put while the canvas pans, can be dragged by its title bar, and the next Thread expanded appears in the same place.
- [x] "Collapse", a press on the canvas, and expanding another Thread each send it back to its resting place. Panning, circling and dragging a circle don't.
- [x] Coming back shows every Thread collapsed, with "last talked in" on the right one. A new Artefact starts with its Thread expanded.
- [x] The circle button is reachable only while a Thread is expanded.
- [x] A draft with its circles, including one drawn and not yet dragged in, disappears from the photo on collapse and returns on expanding that Thread, also after a reload. Another Thread starts with its own draft or none.
- [x] A collapsed bubble with a draft says "unsent message".
- [x] Signing out clears the drafts kept in the browser.
- [x] A circle that was never sent doesn't reach fCrit.
- [x] Keeping a phrase, Pointers on hover, Mark References and the Timeline work as before.
- [x] The tutorial describes the new screen.

## Comments

**2026-12-07 (agent):** Settled with Val in a grilling session. What was weighed:

- **Which surface gives way.** Keeping the panel and stopping bubbles from expanding, or hiding the open Thread's bubble, would each remove the mirror, but neither gives the canvas more room.
- **Marking while everything is collapsed** was turned down. It would let circles pile up with no words, to be worked through afterwards, and a mark is meant to be made in the act of speaking.
- **Where drafts are kept.** In the browser, not in the account: no migration, and unsent circles can't reach the Canvas Snapshot. The cost is that a draft doesn't follow the tester to another computer.

**2026-12-07 (agent):** Built, in commits 2bd8449 and ded0166. Checked in the browser with `npm run dev:offline`; Val's own pass is in `docs/test-plan.md`. Choices made on the way:

- **The expanded Thread's height follows where it is dragged:** it always ends just above the Timeline, so dragging it up makes it taller and down shorter. Where it was left is kept until the page is reloaded.
- **"last talked in" is the Thread with the latest turn,** worked out in the page, so it moves as soon as a message is sent in another Thread. An Artefact with one Thread still shows it.
- **A message on its way stays in its Thread's draft until the server has saved it,** so a reload mid-send doesn't lose it. If the server had in fact saved it, the words are in the draft as well as in the Thread.
- **A Thread can be collapsed, or another expanded, while fCrit is answering.** The reply is there when it is expanded again. Only one message is on its way at a time.
- **Opening another Artefact no longer asks to send or clear the message first,** since the draft waits in its Thread.
- **Drafts are also cleared when a session ends by itself,** not only on "Sign out": the page can't tell the two apart. Say if an expired session should keep them.
- **The tutorial has no picture now.** The old GIF showed the panel. The files in `img/` are unused and still there.
- **The canvas grid** is larger (3000 px) and centred across the screen, now that the Insight Canvas is the whole of it.

What changed: `thread-panel.js` (the expanded Thread's place), `drafts.mjs` (tested in `npm test`), `bubbles.js` (collapsed only), `conversation.js`, `script-tutorial.js`. `timeline-window.js` is now `.mjs`, so `npm test` can import it.

**2026-12-08 (agent):** The lines on unplaced circles, under **Marking** and **Drafts** and in the seventh criterion, are replaced by ticket 16: a new circle goes into the message at once, and none is kept outside a message.

**2026-12-08 (agent):** The line under **What moves**, on the logo, the tutorial button, the controls and the status line at the top-left, is replaced by ticket 17: each control moves to the home of what it acts on, and the status line becomes three places. The "Collapse" button becomes an icon there. Ticket 19 replaces "highlighting keeps a phrase".
