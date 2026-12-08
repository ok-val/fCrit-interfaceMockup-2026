# 19: Keeping an Insight is deliberate

**What to build:** Selecting words in a turn keeps nothing by itself. A phrase is kept as an Insight in one of two ways: by pressing "Keep as Insight" beside the selection, or by selecting it while the highlighter is on. Today any selection in a turn is kept the moment the mouse is released, so a user who selects a phrase to copy it gets an Insight they didn't ask for.

This replaces one line of ticket 10: "Highlighting a phrase in a Thread keeps it as an Insight, with no separate step." Keeping still needs no step to place the phrase on the canvas. What changes is that a selection is no longer a highlight.

**The principles** are listed in ticket 17. Three apply here:

- **A control lives with the thing it acts on (1).** "Keep as Insight" appears at the selected words, and the highlighter sits in the message box with the Thread's other tool.
- **Opposite actions match (6).** Keeping and removing an Insight both happen at the phrase itself.
- **A control looks like what it is (7).** The highlighter is a tool, so it is a bordered button like the brush, filled dark while on.

**Prototype:** `.scratch/fcrit-product/prototypes/button-placement.html`, "Thread expanded". Both ways can be tried there. It is throwaway: rewrite it, don't copy it.

| | Highlighter off | Highlighter on |
|---|---|---|
| Selecting a phrase in a turn | Selects it, and "Keep as Insight" appears beside it | Keeps it at once |
| Copying the selection | Works | Works, but the phrase has been kept |
| After a phrase is kept | The selection is cleared | The selection is cleared, and the highlighter stays on |

- **"Keep as Insight" at the selection.**
  - It appears beside a selection made in a turn of the expanded Thread, the user's or fCrit's. A double-click on a word counts.
  - Pressing it keeps the phrase, as selecting did before.
  - It goes when the selection goes: a press elsewhere, a new selection, or collapsing the Thread.
  - It does not appear for a selection in the message box, or one that reaches outside the turns.
- **The highlighter.**
  - A bordered button in the message box's strip, to the right of the brush, with the tooltip "Keep phrases as Insights".
  - While it is on, every phrase selected in a turn is kept at once, so several can be kept in a row.
  - It stays on until it is pressed again. This is unlike the brush, which disarms after one circle.
  - While it is on it is filled dark, and the pointer over the turns changes, so the user can see which state they are in.
- **One tool at a time.** Arming the brush turns the highlighter off, and the other way round. Collapsing the Thread turns both off.
- **A phrase that can't be kept** is refused with the same messages as today, whichever way it was kept. With ticket 17 built, the message shows above the message box.
- **An Insight already kept** behaves as today: hovering draws its Pointers, and a click opens "Remove this Insight".
- **The tutorial.** The step "Keep a phrase as an Insight" reads: "Select a phrase in an expanded Thread, yours or fCrit's, and press "Keep as Insight" beside it. It is kept and listed on the Thread's bubble. To keep several, press the highlighter in the message box: while it is on, each phrase you select is kept at once. Press it again to turn it off. Hover an Insight, or a turn, to see the circles it is about. Click it to remove it."

`GLOSSARY.md` already has the new wording, in **Insight**.

**Blocked by:** 18

**Status:** ready-for-agent

Checked by hand in `npm run dev:stand-in`:

- [ ] With the highlighter off, selecting a phrase keeps nothing, and Ctrl+C copies it.
- [ ] "Keep as Insight" appears beside the selection, in the user's turn and in fCrit's, and after a double-click on a word.
- [ ] Pressing it keeps the phrase: it is highlighted in the turn, listed on the bubble, and still there after a reload.
- [ ] A press elsewhere removes "Keep as Insight" and keeps nothing.
- [ ] A selection in the message box shows no "Keep as Insight".
- [ ] With the highlighter on, three phrases selected one after another are all kept, and the highlighter is still on.
- [ ] Pressing the highlighter again turns it off, and the next selection keeps nothing.
- [ ] Arming the brush turns the highlighter off. Arming the highlighter turns the brush off. Collapsing the Thread turns off whichever was on.
- [ ] A phrase that overlaps a kept one is refused with today's message, both ways.
- [ ] Clicking a kept Insight still opens "Remove this Insight", with the highlighter on or off.
- [ ] The tutorial step reads as above.

`docs/test-plan.md` gets these rows, and its line on a selection being kept at once is corrected.

## Comments

**2026-12-08 (agent):** Settled with Val in the grilling session of ticket 17. What was weighed:

- **Why at all.** Val noticed, while placing the brush, that a user who only wants to copy a phrase gets an Insight. Claude confirmed it in the code: every selection in a turn is kept.
- **Which way to keep.** Val proposed a highlighter beside the brush, as the Thread's two tools. Claude proposed "Keep as Insight" at the selection: a selection already says which words are meant, so it needs no mode, and it matches "Remove this Insight", which opens at the same spot. Val chose both, with the tutorial covering them so neither is missed.
- **Whether the highlighter stays on.** Claude recommended one use, like the brush, so a forgotten mode can't bring the copy problem back. Val chose to keep it on, for a designer who keeps several phrases in one pass. It is Val's hunch and is to be tested: see `open-questions.md`, "Does a highlighter that stays on cause Insights kept by accident?"

Notes for whoever builds it:

- **Not in scope:** how an Insight reads when its phrase runs across a circle. That is open: see `open-questions.md`, under ticket 10.
- **Not in scope:** the server and the migrations. What is saved for an Insight does not change.

**2026-12-08 (agent):** Built. The rows above were checked in headless Chromium against the offline stand-in; Val's own look is still to come. Decided while building:

- **Copying with the highlighter on:** the table says both that copying works and that the selection is cleared after keeping. The selection is cleared, so to copy a phrase the user turns the highlighter off.
- **A selection that spans two turns** still shows "Keep as Insight". Pressing it gives today's refusal.
- **A selection made with the keyboard** is never kept at once. It shows "Keep as Insight", also while the highlighter is on.
- **Dragging out of the turns with the highlighter on** keeps nothing if the selection reaches other text. Before, the part inside the turn was kept.
- **A kept phrase pasted into the message box** is plain words there.
- **The brush's tooltip** shows past the highlighter, so it doesn't cover it.
