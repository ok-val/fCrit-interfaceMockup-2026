# 17: Controls move to their homes

**What to build:** Every control sits with the thing it acts on, and every message appears beside the control that caused it. Today one row at the top-left mixes "Upload a photo" (the user's Artefacts), "New Thread" (this Artefact) and "Sign out" (the account) around one status line, and the stack it sits in changes height when the Artefact list folds.

This is a move, not a change to what the controls do. The two exceptions are named below: a click on a bubble's head expands it, and "Sign out" is reached through a menu.

**The principles.** Tickets 17, 18 and 19 apply these. Where the tickets are silent, decide by them.

1. **A control lives with the thing it acts on,** and so does its feedback. The things are the account, the user's Artefacts, this Artefact's Threads, and the Timeline.
2. **Prominence follows use.** The more often a control is used, the bigger and easier to find it is. A control nested in something else is smaller.
3. **Exits sit away from the work.** Leaving takes a deliberate step, out of reach of a slip.
4. **Controls keep their place.** Using one control doesn't push another somewhere else.
5. **The Artefact is the content.** Controls go to the edges of the canvas.
6. **Opposite actions match.** Expand and Collapse share a corner and a look.
7. **A control looks like what it is.** A tool is a button, a list is a borderless toggle, and something that adds is prominent. All are real buttons underneath.

**Prototype:** `.scratch/fcrit-product/prototypes/button-placement.html` (double-click to open), variant B, "Artefact open" and "Thread expanded". It is throwaway: rewrite it, don't copy it. Its two dashed slots only stand for later tools and are not built.

| Home | Where | What lives there |
|---|---|---|
| Artefacts | A rail down the left edge | The logo, "Upload a photo", the Artefact list |
| Account and app | Top-right corner | The tutorial, the account menu |
| Canvas tools | A tray at bottom-centre of the stage | "New Thread" |
| A Thread | Its bubble, and the expanded Thread | Expand, Collapse, the message box |
| The Timeline | Its own head, as today | Fold, "Today only", "Everything" |

- **The rail.**
  - The logo is at the top, with "Upload a photo" under it. Upload is always there: it never folds and never scrolls.
  - Under Upload is the "Your Artefacts" toggle, then the list as a vertical stack of tiles, most recently used first as today.
  - The list is the only part that scrolls and the only part that folds.
  - The rail ends where the Timeline begins, so folding the Timeline gives the list more room.
  - With no Artefacts yet, the toggle and the list are absent, and the hint "Upload a photo of an Artefact to start." sits under Upload.
- **The corner.**
  - Two small icon buttons: the tutorial, and an account icon.
  - The account icon opens a menu with the signed-in email and "Sign out". A press elsewhere, or Escape, closes it.
  - Both are absent while signed out, as "Sign out" is today.
- **The tray.**
  - It holds "New Thread" as an icon-only button, with the tooltip "Start a new Thread".
  - It is absent until an Artefact is open.
  - It is centred in the space the rail and the expanded Thread leave free, so it slides left when a Thread expands and back when it collapses.
  - It rests just above the Timeline, and follows that edge when the Timeline folds.
- **Expand and Collapse.**
  - Each is a small icon button at the top-right of its frame: the bubble's head, and the expanded Thread's bar. The icons are a matched pair, each with a tooltip.
  - A click anywhere on a bubble's head, title included, expands it. A drag still moves the bubble. A click on an Insight in the bubble still opens its menu and does not expand.
  - A press on the canvas still collapses.
- **The expanded Thread** starts just below the corner's buttons, at a fixed place. It no longer follows the height of the controls on the left.
- **Messages.** The one status line is replaced by three places. A message's words do not change, only where it shows.

  | Place | Messages caused by | Examples |
  |---|---|---|
  | Under "Upload a photo" | Uploading, and choosing an Artefact from the list | The opening hint, upload progress and errors, a tile click that is refused |
  | Above the message box | Anything done in the expanded Thread | "The circle is in your message. Delete it there to remove it.", a phrase that can't be kept, a message that wasn't sent |
  | Above the tray | "New Thread", and anything done to a Thread while none is expanded | "Wait for fCrit to finish, then start another Thread.", an Insight that wasn't removed from a bubble |

  - A confirmation fades when it is stale. An error stays until it is replaced or the user acts again in that place.
  - Each place shows nothing, and takes no room, when it has nothing to say.
- **The look.** A control's look follows what it is and how much it matters.

  | Kind | Look | Which |
  |---|---|---|
  | Adds something | Prominent, the largest controls | "New Thread" (the most prominent on screen), "Upload a photo" (a step below) |
  | A list | A borderless toggle with a chevron | "Your Artefacts", the Timeline's fold |
  | Nested in something else | Small and quiet | Expand, Collapse, "Today only", "Everything", the tutorial and account icons, menu items |

  - Every one is a real button underneath, with a name a screen reader can say, and the Tab key reaches it.
- **The Timeline's controls** stay where they are. Only the fold's look changes.
- **The tutorial.** Any step that says where a moved control is, is rewritten to match.

**Not in this ticket:** the message box and its brush (ticket 18), and how an Insight is kept (ticket 19).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

Checked by hand in `npm run dev:stand-in`, since the repo has no browser tests:

- [x] Signed in with no Artefacts: the rail shows the logo, Upload and the hint. There is no list, no tray and no Timeline.
- [x] After an upload, the list and the tray appear, and the new Artefact is the first tile.
- [x] With more Artefacts than fit, the list scrolls and Upload stays put. Folding the list leaves Upload where it was.
- [x] Folding the Timeline lengthens the list and lowers the tray.
- [x] "New Thread" expands a Thread, and the tray slides left. Collapsing slides it back.
- [x] On a narrow window the tray and the expanded Thread don't overlap.
- [x] A click on a bubble's title expands it. A drag moves it. A click on one of its Insights opens the menu.
- [x] Expand and Collapse are at the top-right of their frames and show a tooltip.
- [x] The account menu shows the email and "Sign out", closes on a press elsewhere, and "Sign out" clears the page as today.
- [x] An upload error shows under Upload. "Wait for fCrit to finish, then start another Thread." shows above the tray. "The circle is in your message…" shows above the message box.
- [x] No message shows in the old place, and the old row is gone.
- [x] The Tab key reaches every control named here.

`docs/test-plan.md` gets these rows.

## Comments

**2026-12-08 (agent):** Settled with Val in a grilling session, then a prototype. What was weighed:

- **The rule.** Val and Claude agreed on scope: a control lives with what it acts on. Val then extended it to feedback. Claude had proposed one status line at bottom-centre, and withdrew it: the user's eyes are on the control just used, so a message there is seen without being watched for.
- **Upload.** Claude proposed making Upload the first tile of a horizontal list, folding with it. Val chose a vertical rail with Upload pinned above the list, never folding. The rail keeps the top of the canvas clear, and nothing moves when the list folds or grows.
- **New Thread.** Claude proposed the top-right corner. Val chose a tray at bottom-centre, as in Figma, because it is the most used control and the tray can take more tools later. What those tools are is not known yet.
- **The tray's behaviour.** The prototype offered a filled pill that never moves (A), a tray that follows the free space (B), and a large round button with the Thread always stopping above it (C). Val chose B, without the word on the button. Claude had recommended a fixed place; the slide is small, and it keeps the tray clear of the Thread on any window width.
- **Before an Artefact is open.** B showed the tray greyed. Val chose absent: a greyed icon with no word says nothing, and it draws the eye from Upload.
- **The look.** Claude proposed sorting controls by what is printed on them (icon, icon and word, word). Val turned that down for a rule of kind and hierarchy: prominence follows how much a control is used, a list is a borderless toggle, a tool is a button, and something that adds is prominent.
- **Sign out** goes in a menu so it is two deliberate clicks, away from the controls used during work.

Notes for whoever builds it:

- **One function sets every message today,** from about 25 places in `client/conversation.js`. Each call needs one of the three places. The rule is the control that caused it, not the subject of the message.
- **The expanded Thread's top edge** is tied today to the height of the top-left controls. That tie goes.
- **The Artefact list is horizontal today.** Its tiles are placeholders; this ticket does not change what a tile shows.
- **Not checked in the prototype:** panning, dragging bubbles, and anything on the server. Its interactions were not clicked through in a browser.

**2026-12-08 (agent):** Built. Every row above was checked in headless Chromium against `npm run dev:offline`; Val's own look is still to come. Decided while building:

- **"New Thread" is filled dark.** The prototype had it white, like Upload, but the ticket makes it the most prominent control on screen.
- **A dragged Thread** sends the tray to the wider of the two spaces beside it, and can't be dragged over the corner's buttons.
- **On a narrow window** the expanded Thread gets narrower (down to 220px), so the tray fits beside it. Below about 480px they can still overlap.
- **A message the server refused** still shows as an error in the conversation, as before. Only "Wait for fCrit to finish, then send your message." moved above the message box.
