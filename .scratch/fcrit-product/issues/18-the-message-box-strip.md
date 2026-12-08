# 18: The message box gets a tool strip, with Send

**What to build:** The message box has a strip along its bottom edge, inside its border, with the brush at the left and a Send button at the right. Today the brush is a small icon floating over the corner of the text and is easy to miss. It is not a real button, so the Tab key can't reach it. Sending has no control at all: Enter sends, and nothing on screen says so.

**The principles** are listed in ticket 17. Three apply here:

- **A control lives with the thing it acts on (1).** The brush and Send act on the message, so they sit in the message box.
- **Prominence follows use (2).** Sending is the most frequent act in a Thread, so it gets a visible, filled button, and the brush grows to full size.
- **A control looks like what it is (7).** Both are tools, so both are real bordered buttons.

**Prototype:** `.scratch/fcrit-product/prototypes/button-placement.html`, "Thread expanded". It is throwaway: rewrite it, don't copy it. It also shows the highlighter, which belongs to ticket 19.

- **One frame, two parts.** The text is on top and the strip is below it, inside the same border, so the tools read as part of the message box. The focus outline goes round the whole frame.
- **No extra height to speak of.** The box already keeps room at its foot to hold text clear of the brush. The strip takes that room.
- **The brush.**
  - A bordered button at full size, about 36px, with the tooltip it has today.
  - It is filled dark while armed, as today, and still disarms after one circle.
  - It is a real button: the Tab key reaches it, and Space or Enter presses it.
- **Send.**
  - A filled button at the right end of the strip, with an arrow and the tooltip "Send (Enter)".
  - It is greyed, and does nothing, while the message is empty and while fCrit is replying.
  - A message that is only a ◯ is not empty.
  - Enter still sends, and Shift+Enter still starts a new line.
- **The placeholder text** stays as it is.

**Blocked by:** None (can start immediately). It touches the same page as ticket 17, so building it after 17 avoids two changes to the same lines.

**Status:** ready-for-agent

Checked by hand in `npm run dev:stand-in`:

- [ ] The strip is inside the message box's border, and long text scrolls above it without running under the buttons.
- [ ] Send is greyed in an empty box, live after a letter or a ◯, and greyed again once the box is emptied.
- [ ] Pressing Send sends the message, as Enter does. Shift+Enter makes a new line.
- [ ] Send is greyed while fCrit is replying, and live again after the reply if the box has a message.
- [ ] The Tab key goes from the text to the brush to Send. Space on the brush arms it.
- [ ] Drawing a circle with the brush works as before, and the brush disarms.
- [ ] A draft still comes back on expanding and after a reload.

`docs/test-plan.md` gets these rows.

## Comments

**2026-12-08 (agent):** Settled with Val in the grilling session of ticket 17. What was weighed:

- **Where the brush lives.** Moving it to the bottom tray, beside "New Thread", was turned down. A circle can be drawn only while a Thread is expanded and it lands in the message, so the brush is part of writing a turn. In the tray it would be dead on arrival, and far from the box its circle goes into.
- **Its size.** Val found it too small and easy to miss, and was wary of a bigger brush making the box taller with wasted room. The strip keeps the place Val said felt right, on the bottom edge of the box, in room the box already keeps.
- **Send.** Added because the most frequent act in a Thread had no visible control. Its greyed state also shows when a message can't be sent.

**2026-12-08 (agent):** Built. Every row above was checked in headless Chromium against `npm run dev:offline`; Val's own look is still to come. Decided while building:

- **Send is also greyed while fCrit is at work on something else** (a photo being uploaded, a Thread being started), because Enter is refused then too.
- **After a press on Send,** the caret is back in the text, so writing carries on.
- **The strip counts as the message box:** a circle dropped on it goes into the message, and a press between its buttons puts the caret in the text.
- **The tooltips** show beside their buttons, inside the strip.

Found, not changed: a ◯ drawn as the first thing in an untouched box takes one Backspace too many to delete in Chromium. It did before this ticket too.
