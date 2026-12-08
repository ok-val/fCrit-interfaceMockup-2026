# 16: A new circle goes into the message at once

**What to build:** A circle just drawn goes into the message being written by itself, so no circle is ever on the Artefact without a message that contains it. Today a new circle appears on the photo only, and the page asks the user to drag it in. One that is never dragged in shows in no turn, so the evidence can be forgotten, and it stays on the photo as clutter with no way to remove it.

This replaces two lines of ticket 14: under **Marking**, "A new circle stays on the photo as a faint draft until it is dragged into the message", and under **Drafts**, "any circle drawn but not yet dragged in".

| | A new circle | A mark that already exists |
|---|---|---|
| How it starts | The user presses the brush and draws on the Artefact | A saved turn made it |
| How it gets into the message | By itself, at once, where the caret last was | The user drags it in, to the spot they mean |
| If its ◯ is deleted from the message | The circle leaves the Artefact too | Only that reference goes; the mark stays |

- **Where it lands.** At the caret's last place in the message box, or at the end of the message if the caret was never there. Pressing the brush takes the focus out of the box, so the page remembers the caret's last place. A space follows the ◯, and the caret sits after that space. A space is added before the ◯ when the character before it is a letter. Words that were highlighted are not replaced: the ◯ goes after them.

  | The message box before drawing | After drawing |
  |---|---|
  | empty | `◯ ` |
  | `I like this`, caret at the end | `I like this ◯ ` |
  | `I like this｜ but not the leg`, caret at ｜ | `I like this ◯ but not the leg` |
  | `the leg is heavy`, box never clicked since the Thread was expanded | `the leg is heavy ◯ ` |

- **Leaving and coming back.** A new circle is on the Artefact exactly as long as a ◯ for it is in the message. Deleting its last ◯ removes it, by Backspace, by cutting, or by deleting everything. If the ◯ comes back, by undo or by pasting, the circle comes back. The page remembers a removed circle until the Thread is collapsed. The spaces around a deleted ◯ stay as typed.
- **Pointing at it twice.** A new circle on the Artefact can still be dragged into the message, to point at it again in the same message. The circle then leaves only when its last ◯ is deleted. This is one mark made by one turn, not a **Mark Reference**.
- **Marks from saved turns** are dragged in as today, from the Artefact or from a turn in the Thread. A click on one does nothing.
- **A message that is only a ◯** can be sent, as today.
- **A message on its way.** A circle belongs to its draft while the message in the box contains it, or while the message on its way does. A circle drawn while fCrit is looking goes into the box and stays there after the reply.
- **The draft keeps the space at its end.** Today the message is trimmed before it is kept, so after a collapse or reload the next word typed touches the ◯. The kept draft is now what the box holds. A sent message is still trimmed, and a box of only spaces is no draft (no "unsent message" label).
- **Old drafts.** A draft kept before this change can hold a circle that was never dragged in. It is not shown and is gone from storage at the next change to that draft. The draft's words stay. No code carries such circles over, and no message appears.
- **The texts.**
  - Message box, when empty: "What can you see? Circle a place with the brush, and the circle goes in here."
  - Status line, after a photo is added: "Circle a place with the brush: the circle goes into your message."
  - Status line, after a circle is drawn: "The circle is in your message. Delete it there to remove it."
  - Tutorial step "Circle a place as you write": "In an expanded Thread, press the brush in the message box and draw round a place on the Artefact. The circle goes into your message where your caret was. Delete it there to remove it. Press Enter to send. A circle on the Artefact, new or from an earlier turn, can be dragged into your message, to point at that place again. A message you haven't sent waits in its Thread, and its bubble says "unsent message"."

`GLOSSARY.md` already has the new wording, in **Artefact Mark** and **Draft**.

**Blocked by:** 14

**Status:** ready-for-agent

Checked by `npm test`, through the draft module:

- [x] A draft holds a circle only while the message in the box, or the message on its way, contains it.
- [x] A draft kept before this change opens without its unplaced circles, and with its words.
- [x] The kept draft keeps the space at its end, a sent message is trimmed, and a box of only spaces is no draft.

Checked by hand in `npm run dev:stand-in`, since the repo has no browser tests:

- [x] Drawing with an empty box gives `◯ `, and typing carries on after it.
- [x] Clicking in the middle of a sentence and then drawing puts the ◯ there.
- [x] Backspace over the ◯ removes the circle from the Artefact. Ctrl+Z brings it back.
- [x] A new circle dragged in a second time stays when one ◯ is deleted, and goes when the other is.
- [x] Deleting the ◯ of a mark from an earlier turn leaves that mark on the Artefact.
- [x] Draw, collapse the Thread, expand it: the ◯, the space after it and the circle are all back. The same after a reload.
- [x] A message that is only a ◯ is saved as a turn.
- [x] A circle drawn while fCrit is looking stays in the box after the reply. 
- [x] The four texts read as above.

`docs/test-plan.md` gets these rows, and its line on "a circle drawn and not yet dragged in" is corrected.

## Comments

**2026-12-08 (agent):** Settled with Val in a grilling session. What was weighed:

- **Why at all.** Val's intention from the start was that every circle is paired with a message. What was built was looser, and ticket 14 accepted it in writing. Val named two costs: a circle that never enters a message surfaces in no turn and may go unaddressed, and it clutters the Artefact.
- **Where it lands.** Always at the end of the message is simpler, but a circle then can't go into a sentence already written. The glossary says a mark sits inline at the spot it belongs to, so a new circle follows the caret.
- **Deleting the ◯.** Keeping the circle on the Artefact until the message is sent was turned down: until then it is the stray circle this ticket removes, and it would need its own way to delete it.
- **Old unplaced circles.** Putting each into its message at the end was turned down: it writes a circle at a spot the user never chose. fCrit is at the prototype stage, so starting fresh is acceptable.
- **Letting the brush work only once the message has words** was turned down earlier: a message that starts with a circle, or is only a circle, is natural.

Notes for whoever builds it:

- **The pairing rule belongs in the draft module** (`client/drafts.mjs`, tested in `client/drafts.test.mjs`), so `npm test` can check it. The module already works out which circles a message uses.
- **The rest is page code** in `client/conversation.js`: the drawing handler, the code that drops a dragged circle into the box, the function that reads the box (it trims today), and the collapse code. The message box has no paste, cut or undo handling of its own; the browser's defaults apply.
- **Not in scope:** the Mark Reference entry in the glossary, the server, and the migrations.

**2026-12-08 (agent):** Built. `npm test` checks the three draft rules. Claude ran the by-hand list in headless Chrome against `npm run dev:offline`, with real key and mouse events, and every item passed; the boxes are left for Val's own pass. Choices made on the way:

- **The space after the ◯.** When the caret is just before a space, as in the ticket's third row, that space is used and no second one is added. The caret goes after it.
- **The space before the ◯** is added after a letter or a digit ("leg 2 ◯"), not after punctuation or another ◯.
- **The message box now shows spaces as typed** (`white-space: pre-wrap`), so the space after a ◯ is seen and the caret sits after it.
- **A ◯ in the message box can be selected**, so it is cut, copied and pasted with the words round it. Before, a cut or copy left the ◯ out, and pasting could not bring a circle back. A ◯ in a sent turn is still not selectable.
- **A pasted ◯ whose circle the Thread no longer knows is dropped from the box**: one cut before the Thread was collapsed, or copied from another Thread's draft. The server would refuse a message that points at it.
- **Expanding a Thread puts the caret at the end of its message**, where the browser put it at the start. So a circle drawn before the box is clicked goes at the end, and typing carries on there.
- **The line break Chrome leaves in an emptied box** is not counted as part of the message. Without this the kept draft ended in a line break once the trim was gone.
- **A ◯ goes into the box the way typing does**, through the browser's own editing (`document.execCommand('insertHTML')`), for a new circle and for a dragged one. So Ctrl+Z straight after drawing takes the ◯ out again, and the circle with it. Put in by the page's own code, as a dragged circle was before, the ◯ was outside the browser's undo history: Ctrl+Z then took out earlier words and brought back old circles. The command is marked deprecated, but browsers offer no other way to make an edit that undo knows about.
- **Not checked:** Firefox and Safari.
