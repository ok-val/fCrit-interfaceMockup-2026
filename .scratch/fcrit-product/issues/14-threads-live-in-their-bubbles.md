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

- [ ] The left panel is gone, and the Insight Canvas fills the screen.
- [ ] Expanding a bubble shows the whole conversation and a message box, and a message sent from it gets fCrit's reply there.
- [ ] The expanded Thread stays put while the canvas pans, can be dragged by its title bar, and the next Thread expanded appears in the same place.
- [ ] "Collapse", a press on the canvas, and expanding another Thread each send it back to its resting place. Panning, circling and dragging a circle don't.
- [ ] Coming back shows every Thread collapsed, with "last talked in" on the right one. A new Artefact starts with its Thread expanded.
- [ ] The circle button is reachable only while a Thread is expanded.
- [ ] A draft with its circles, including one drawn and not yet dragged in, disappears from the photo on collapse and returns on expanding that Thread, also after a reload. Another Thread starts with its own draft or none.
- [ ] A collapsed bubble with a draft says "unsent message".
- [ ] Signing out clears the drafts kept in the browser.
- [ ] A circle that was never sent doesn't reach fCrit.
- [ ] Keeping a phrase, Pointers on hover, Mark References and the Timeline work as before.
- [ ] The tutorial describes the new screen.

## Comments

**2026-12-07 (agent):** Settled with Val in a grilling session. What was weighed:

- **Which surface gives way.** Keeping the panel and stopping bubbles from expanding, or hiding the open Thread's bubble, would each remove the mirror, but neither gives the canvas more room.
- **Marking while everything is collapsed** was turned down. It would let circles pile up with no words, to be worked through afterwards, and a mark is meant to be made in the act of speaking.
- **Where drafts are kept.** In the browser, not in the account: no migration, and unsent circles can't reach the Canvas Snapshot. The cost is that a draft doesn't follow the tester to another computer.
