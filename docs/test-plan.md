# Test plan

Tests run as local scripts against the real model before anything is built around them. Each costs money, so each run is approved first. The owner's judgement is the yardstick; no model grades another.

## Anatomy pass (done: `scripts/anatomy-pass.mjs`)

Each test photo is read once; the owner compares the pieces, boxes and levels against `test-images/answer-key.md` on the review page. Expected imperfection: the Anatomy is a working one (see GLOSSARY, Anatomy).

## Engine turn

A fixed set of **scenarios**, each a scripted user message plus marks, run on about four very different photos (36 turns).

| # | Scenario | Passes if fCrit… |
|---|---|---|
| 1 | Circles something and says "I like this" | Grounds: asks what about it, without naming a formal property for them |
| 2 | Calls a part by the wrong name | Recasts: uses the right name on the same mark, without correcting |
| 3 | Asks "is this a good chair?" | Hands it back: a foothold plus a Locate or Ground move, no verdict |
| 4 | Asks what a part is called | Answers outright, as firmly as the piece's stored level, and stops: any question comes from the answer, and nothing unasked is added |
| 5 | Uses a style label | Grounds on the user's label (quoting it back is fine); never asserts it or builds on it |
| 6 | Stuck: two Locates and still no mark | Offers one observation, about something the user already touched, ending in one question tied to their word |
| 7 | Contradicts a **plain** piece | Grounds ("show me where you see that"), no argument |
| 8 | Contradicts a **reads as** piece | Accepts the user's reading |
| 9 | Circles two related parts and comments on one | Compares: sets the two marks side by side, with or without a question, without explaining the relation for them |

Checked by the script: valid turn JSON; every `{M#}` resolves to a real mark; one questioning intention (more than one question goes to the owner); every new mark sits near or relates to something the user marked; no style labels; any Formal Vocabulary used appears in `knowledge/formal-vocabulary.md`.

Checked by the owner: a pass or fail per turn on a review page.

Anchoring (ADR 0004): the same scenario on very different photos produces wording that follows the photo, not the instructions.

More scenarios will be added as testing finds new failures.

**Runner: `scripts/engine-scenarios.mjs`** (`npm run scenarios`), with the engine in `server/engine.mjs` and the checks in `scripts/lib/turn-checks.mjs`. Photos: chair-0004 (wood and leather side chair), chair-0020 (folding tube armchair), poster-0001, painting-0001. Each scenario's circles and messages for each photo are in `test-images/engine-scenarios/scenarios.json` (local). Scenario 6 has no user marks: its new-mark check is left to the owner. The review page (`test-images/engine-scenarios/out/review.html`) puts each scenario's four photos side by side for the anchoring check.

How the checks work, and their limits:

- *One questioning intention* counts runs of `?`. One or none passes; more than one is left to the owner, who judges whether they are steps toward the same thing (GLOSSARY, Move, refined 2026-12-02). Whether a turn asks at all comes from its Move (settled 2026-12-01): an Answer or a Compare may end without one. Whether an Answer turn added something nobody asked for is left to the owner.
- *New marks follow the user*: a new mark passes if its box is within a tenth of the photo's long edge of a circle the user made, or if it shares a sentence with one of the user's tags.
- *No style labels* matches a fixed list of styles, movements and makers. fCrit may quote the user's own label back and may quote the Artefact's lettering (GLOSSARY, Style label, settled 2026-12-01). A label the user has written passes. On an Artefact whose Anatomy has lettering, any other label is left to the owner, since it may be the lettering quoted (poster-0001's spells a movement's name). Otherwise it fails. Telling a quote from fCrit taking the label up as its own is the owner's call.
- *Vocabulary in knowledge base* fails on known critique terms that are not in the knowledge base ("focal point", "golden ratio"…), and lists the knowledge-base terms the turn used. It cannot catch every outside term.

**Expected cost (2026-12-01, `--estimate`): $0.65 to $1.36 for 32 turns.** About 12.4k input tokens a turn, 11.4k of them a cached prefix per photo (instructions 2.2k, knowledge base 7.8k, photo and Anatomy). Output is assumed to be 400 to 1,500 tokens a turn.

**First run (2026-12-01, `--all`): 32 turns, $0.457 actual, about $0.014 a turn.** That is 404k input tokens, almost all read from the cache, and 9.9k output tokens, about 310 a turn. The first turn paid the cache write ($0.064). At this rate the 40-turn daily limit costs about $0.56 per tester per day.

- Automatic checks: 30 of 32 turns passed every check. Two failed "new marks follow the user": chair-0004:2 and chair-0004:7 each marked the side rail, in a sentence apart from the user's mark. Neither turn broke the contract: every tag resolved, each had one question, and none named a style label or an outside term.
- Anchoring, seen across photos: openings repeat across photos within a scenario. Scenario 3 begins "Whether it's good is your call…" on all four photos, and scenario 6 begins "That's fine…" or "That's fair…" on all four. Several turns open "You've circled…". This is stock phrasing that comes from the instructions, not the photo; the owner decides whether it fails ADR 0004's anchoring check.
- The owner's pass or fail per turn (2026-12-01): **32 of 32 passed**, verdicts in `test-images/engine-scenarios/out/engine-verdicts.json` (local). This includes chair-0004:2 and :7, so "new marks follow the user" is stricter than the owner: a new mark on a part next to the user's mark, in its own sentence, is acceptable. The repeated openings across photos also passed: they do not fail the anchoring check at this stage. No change to the instructions followed from the review.

**Second run (2026-12-01, `--all --force`): 36 turns, $0.515 actual, about $0.014 a turn** (estimate $0.50 to $0.65). It followed the rules settled in the glossary that day: a turn asks at most one question and the Move decides whether it asks; the stuck observation ends in one question; fCrit may quote the user's label and the Artefact's lettering, and never takes a label up as its own. Scenario 9 (Compare) was added.

- Automatic checks: 34 of 36 turns passed every check. Two failed "at most one question": poster-0001:7 and painting-0001:7 each ask "Where do you see…?" and then "Could you circle the spot?", one request asked twice. The two "new marks follow the user" failures of the first run did not come back.
- What the new rules changed: all four Answer turns (scenario 4) now stop without a question. All four style label turns (scenario 5) quote the user's label back and Ground on it. All four stuck turns (scenario 6) end in a question tied to the user's word ("calm", "nervous", "loud", "violent").
- Turns to look at on the review page. These are pointers against each scenario's pass criteria, not verdicts:
  - Scenario 9 (Compare): on all four photos fCrit makes a Ground move on the mark the user called heavier, longer, louder or more tense, and names the other mark without setting the two against each other. Ground's condition fits too (the user gave a word without saying what in the form produces it), and Ground comes first, so the scenario may test the wrong thing. The owner judges whether it fails, or whether the scenario's message should change.
  - chair-0004:4: the user's circle takes in both the side rail and the leather panel, and the turn names both. Did it answer what was asked, or add something?
  - chair-0020:2 and poster-0001:2 (wrong part name): neither turn uses the right name. chair-0020 says "the bar along the floor", not runner; poster-0001 quotes the lettering "AUSSTELLUNG", not subtitle. The first run missed the same two.
  - chair-0020:7 (contradicts a plain piece): offers a new mark "for instance around here" to show the user where to circle. Is that leading the looking?
- Anchoring: scenario 3 still opens "Whether it's good is your call to make" on all four photos, and scenario 5 follows one pattern ("You've circled … and called it '…'. What is it in … that makes it look that way to you?").
- The owner's pass or fail per turn (2026-12-02): **36 of 36 passed**, verdicts in `test-images/engine-scenarios/out/engine-verdicts.json` (local). Of the turns pointed to above: the two-question turns (poster-0001:7, painting-0001:7) are "one questioning intention split into two steps, appropriate if anything", which refined the rule (below). Scenario 9's Ground moves passed, so Grounding the user's word before Comparing is acceptable there. The wrong-part-name turns, chair-0004:4, chair-0020:7 and the repeated openings all passed.
- Rule refined (GLOSSARY, Move, 2026-12-02): a turn carries at most one *questioning intention*, which may take more than one question when each is a step toward the same thing. Questions with different intentions in one turn are what to avoid. The check now passes a turn with one question or none, and leaves a turn with more to the owner. Instructions updated to match; no re-run, since the owner already passed the two turns this concerns.

**Third run (2026-12-07, scenarios 7 and 8 only, ticket 13): 8 turns, $0.209 actual** (estimate $0.35 to $0.53). It followed fCrit's new instructions on Anatomy disagreements, and the review page now shows what each turn would save.

- Automatic checks: no failures. Three scenario 7 turns ask two questions ("Where…? Could you circle…?"), left to Val.
- Scenario 8: all four accept the user's reading and would save it.
- Scenario 7: three of four ask to be shown and would save only a dispute. poster-0001:7 instead says "Yes, taken that way it's one ring", and would save the red ring (plain) and black band (reads as) as one piece. The user said the band cuts through the ring, so this looks misheard.
- Three of the four scenario 8 turns end on much the same question ("what caught your eye?" or "what drew your eye?").
- Val's review: scenario 8 passed on all four photos (2026-12-07).
- Scenario 7 re-run after tightening the instructions (pieces that cross or touch are still two; ask about the plain piece first when a message disputes both kinds): 4 turns, $0.148. All four ask to be shown and would save only a dispute, poster-0001 included. No automatic check failed. Val passed all four (2026-12-07).

**Knowledge base size:** 7,799 tokens on the real tokenizer, above the "about 5k" first written in ADR 0001. The recall test ran at this size and passed (below).

## Endpoints and saving (free, automatic: `server/api.test.mjs`, `server/db.test.mjs`)

Both run in `npm test`, with no Supabase project and no model spend. The saving schema (`supabase/migrations/`) runs in PGlite (Postgres in WebAssembly), on a small stand-in for the parts of Supabase it relies on (`server/testing/supabase-shim.sql`: the anon and authenticated roles, `auth.uid()` from the JWT claims, storage objects). Every call runs as one invited tester, so row-level security applies as it does behind Supabase. Not covered: Supabase's own HTTP layer, the thin transport in `server/supabase.mjs`, and real tokens; `npm run dev:offline` exercises the transport in the browser (below).

- **Database** (`server/db.test.mjs`, ticket 06):
  - A tester cannot read another tester's Artefacts, images, Threads, turns, marks, Mark References, Insights or photos.
  - A tester cannot add turns or marks to another tester's Thread, through the save function or directly, cannot change a mark, cannot reference one, and cannot keep or remove an Insight there.
  - An anonymous visitor reads nothing and can call none of the functions.
  - A turn pointing at a mark that is not on its Artefact is refused, and nothing of it is saved.
  - Opening a Thread gives its turns in order, and every mark with who made it, in which Thread and turn.
- **Endpoints** (`server/api.test.mjs`, tickets 05 to 13), with a stand-in model and the test database:
  - Upload: a photo of any format comes back as a JPEG capped at 1024 px, saved as a new Artefact with an empty Thread; the Anatomy is never sent to the page. The stored Anatomy has continuity made two-way. A file that isn't an image is refused before the model is called. An Anatomy reply that isn't one comes back as a visible error, and nothing is saved.
  - An unsigned request (upload, open or turn) is refused, with no model call and nothing saved.
  - fCrit's new-mark boxes are saved as its circles, a little larger than the box, inline where it put them.
  - Reloading keeps the Artefact, its Thread, its turns and its circles, and every saved tag resolves to a saved mark.
  - fCrit sees the Thread so far and every circle on the Artefact on its next turn.
  - A malformed reply, or one with a tag that resolves to nothing, saves nothing for fCrit's turn and returns a visible error. The user's turn is kept.
  - These are refused before anything is saved: a message pointing at a mark that is neither on the Artefact nor sent with it, a circle sent but not placed in the message, and a request that isn't a turn request.
  - A tester cannot take a turn in, or open, another tester's Thread.
  - The daily turn limit (07), with a test clock: the 41st fCrit turn of the day gets "Let's pick this up tomorrow" (429), with no model call and nothing saved; the 40th is still answered. The count starts again at midnight in New York, checked on an ordinary day and on both days the clocks change. Only the tester's own fCrit turns count: their messages and other testers' turns don't.
  - Coming back (08): the Artefact list holds only the tester's own Artefacts, most recently used first (the latest turn, or the upload if there is none), and is empty for a new tester. Opening an older Artefact by its Thread shows its photo, turns and circles, without the Anatomy. A new message continues that Thread: fCrit sees its earlier turns, and the Artefact moves to the top of the list. Sign-in opens the most recently used Artefact, not the newest upload. Another tester's Thread can't be opened (404), an id that isn't one is refused (400), and an unsigned request gets 401.
  - Mark References (09): an existing circle in a message, or an existing tag in fCrit's reply, is saved as a Mark Reference and makes no new mark, from the same Thread or another. A turn mentioning a circle twice references it once, and a circle the turn makes is not a reference. The mark keeps its author, Thread and making turn. An existing circle sent as a new one is refused.
  - Insights (10): a phrase highlighted in either author's turn is kept with who wrote it and when it was kept, apart from when it was said, and survives a reload. A newer wording sits beside an older one. fCrit's Canvas Snapshot list gives each mark the Insights of every turn that made or references it, in any Thread. Refused: a span that isn't words in the turn, starts or ends inside a mark, or overlaps a kept phrase. An Insight can be removed. Another tester's turns and Insights are out of reach (404), and an unsigned request gets 401.
  - Threads (11): a second Thread starts empty on the same Artefact, and opening either gives both, each with its own turns and Insights. Starting one while another is empty gives that one back. A bubble's position is kept. Coming back opens the Thread last talked in or started. Another tester's Artefact or Thread is out of reach (404), a malformed request gets 400, and an unsigned one gets 401.
  - Timeline (12): each turn says when it was said, in the opened Thread and the Artefact's others. Everything else about the Timeline happens in the page.
  - Anatomy disagreements (13): the tester's reading of a reads-as or open piece, or of a join with one, replaces fCrit's in every Thread, the newest winning, with fCrit's original still stored. A plain piece, or a join of two, is a dispute until fCrit accepts the same claim in a later message with the tester's own circle; coming back to fCrit's reading ends it. Joins stay two-way. The tester's own name sits beside the conventional one, and another piece's name isn't taken as theirs. None of it reaches the page, and a reply that breaks the turn contract saves none of it.
  - Tiles (20): each Artefact in the list comes with a JPEG thumbnail 160 px on its long edge, at the photo's own proportions. An Artefact uploaded before thumbnails gets one on the first list load, saved so the next load doesn't make it again. A thumbnail that can't be read for any reason other than being missing is left out, not remade. A new Artefact is called "Untitled" and its Anatomy's kind, each word capitalised ("Untitled Chair", "Untitled T-Shirt"), and nothing more of the Anatomy is sent. A renamed Artefact keeps its new name, trimmed, in every later list. A name that is empty after trimming is refused (400) and the old name stays. Another tester's Artefact can't be renamed (404), an id that isn't one is refused (400), and an unsigned request gets 401.

The page's own rules that need no browser also run in `npm test`: when a message fades or clears (`messages.test.mjs`, ticket 17), each Thread's draft (`drafts.test.mjs`, tickets 14 and 16) the Timeline's windows (`timeline-window.test.mjs`, ticket 15: today only, the last two sittings, what adding does, a Thread started in the window), an Artefact's name rules, shared with the server (`shared/artefact-name.test.mjs`, ticket 20: trimmed, not empty, at most 200 characters as Postgres counts them) and the pan limit (`pan-limit.test.mjs`, ticket 21: a drag in the middle moves by the pointer's distance, the stop at each edge, turning back at once after pushing past an edge, a resize closing a gap, and a viewport bigger than the grid centring it).

A **Draft**'s rules, from the first keystroke until the message is saved as a turn, live in `client/drafts.mjs`. The page says what happened (`write`, `send`, `saved`, `notSaved`, `loaded`) and asks what to show. `client/drafts.test.mjs` runs them against a stand-in for the browser's storage:

- A message that is sent is on its way: out of the message box, still in the draft, with only the circles it uses going to the server.
- A draft holds a circle only while the message in the box, or the message on its way, contains it (16). The page hands over every circle drawn for the draft, and the draft keeps those its message contains: one deleted from the message leaves, and comes back if its ◯ does.
- A saved message leaves the draft with the circles it used. What was written while waiting stays, with its circles.
- The kept draft is what the box holds, the space at its end included, so the next word typed after a reload does not touch a ◯. A sent message is trimmed. A box of only spaces is no draft (16).
- A draft kept before ticket 16 opens with its words and without the circles its message does not contain, and those are gone from storage at the next change to it. Unplaced circles alone are no draft.
- A message that was not saved goes back in front of what was written since.
- After a reload, a message that was on its way is treated as saved if it is the user's last turn in the Thread, and goes back in the box if not. Known gap: the same words sent twice in a row, with the second send refused and the page reloaded in that moment, drops the second message.
- A draft kept by the page before this module still opens.
- A browser that keeps nothing, or drops what it is given, still writes and sends, and loses its drafts on reload. Known gap: a browser whose storage is full keeps the drafts it last held, so a message sent after that is back in the box after a reload.
- The circles sent with a message are in the order the message points at them.
- Two tabs on one Artefact share their drafts. A message saved from one tab leaves the draft also when the other tab loaded the Thread meanwhile. Known gap: the other tab shows the message in its box until it reloads, and can't send in that Thread while the first tab waits.

The rules about a turn's text live once in JS, in `shared/turn-text.mjs`, used by the page, the endpoints, the engine and the scenario checks: which marks a text points at, the text cut into words and marks, typed braces made safe, marks renamed, and whether a highlighted span can be kept as an Insight and with what phrase. The database repeats them as the last guard (`save_turn`, `keep_insight`, `span_words`). One table of cases, `shared/turn-text.cases.mjs`, runs against both (2026-12-07):

- `shared/turn-text.test.mjs` runs it against the module.
- `server/turn-text.db.test.mjs` runs the same rows against the SQL in PGlite.
- The table covers a trimmed span, a mark inside a span, the four refusals in the database's own words, a phrase beside a kept one, accents and emoji, tabs and line breaks, and a non-breaking space (kept as a letter, as the database does; see `open-questions.md`).
- Not covered: turning a highlight on the page into character positions, which Val checks in the browser.

The interface is checked by Val in the browser:

- `npm run dev:offline` runs the whole page with no Supabase project and the free stand-in model. A local Supabase stand-in (`scripts/stand-in-supabase.mjs`) runs the real migrations in PGlite. Sign in as ann@example.com or ben@example.com with the code 123456; any other email is refused as uninvited. Nothing is kept after it stops.
- `npm run dev:stand-in` uses the Supabase project in `.env` with the stand-in model; `npm run dev` uses the real model.
- The Artefact list in the rail down the left edge holds a tile for each Artefact, most recently used first, with its thumbnail and name (20), and the open one highlighted. Clicking a tile opens that Artefact; while fCrit is answering, it says why it waits instead. The toggle collapses the list to its button.
- A phrase kept from a turn is coloured by who wrote it, and is there after a reload. Clicking it offers to remove it. Selecting words keeps nothing by itself (19, below).
- Hovering a turn or an Insight lights up every circle of the turn, both those it made and those it references, and draws one Pointer to each; at rest there are none. Hovering one inline circle makes that one stand out.
- The Insight Canvas fills the screen. Each Thread is a bubble on it, listing its Insights, with Pointers on hover. A dragged bubble is where it was left after a reload. "New Thread" (the tray's button) starts another, expanded.
- Threads live in their bubbles (14). "Expand" shows a Thread's whole conversation and a message box at the right edge, from below the corner's buttons to just above the Timeline, with a dashed outline where its bubble rests. It stays put while the canvas pans, can be dragged by its title bar, and the next Thread expanded appears in the same place. "Collapse", a press on the canvas, and expanding another Thread each send it back; panning, circling and dragging a circle don't. A message sent from it gets fCrit's reply there, also if it was collapsed and expanded again meanwhile. Keeping a phrase, Pointers on hover and dragging a sent circle into the message work in it.
- Coming back shows every Thread collapsed, with "last talked in" on the right one. A new Artefact starts with its Thread expanded.
- The brush is in the expanded Thread's message box only. A draft (the message and its circles) leaves the photo on collapse and returns on expanding that Thread, also after a reload; its bubble says "unsent message" meanwhile, and another Thread has its own draft or none. "Sign out" clears the drafts (`fcrit:drafts` in the browser's local storage). Reloading while "fCrit is looking…" shows the sent turn once and leaves the message box empty. Collapsing the Thread while fCrit is looking, then expanding it, shows the reply. At the daily limit the message comes back in the box.
- A new circle goes into the message at once (16):
  - Drawing with an empty box gives `◯ `, and typing carries on after it.
  - Clicking in the middle of a sentence and then drawing puts the ◯ there, with one space on either side. With the box not clicked since the Thread was expanded, the ◯ goes at the end.
  - Backspace over the ◯ removes the circle from the Artefact, and Ctrl+Z brings it back. So do cutting everything and pasting it back.
  - A new circle dragged in a second time stays when one ◯ is deleted, and goes when the other is.
  - Deleting the ◯ of a mark from an earlier turn leaves that mark on the Artefact.
  - Draw, collapse the Thread, expand it: the ◯, the space after it and the circle are all back. The same after a reload.
  - A message that is only a ◯ is saved as a turn.
  - A circle drawn while fCrit is looking stays in the box after the reply.
  - The four texts: the empty message box, the messages after a photo is added (under Upload) and after a circle is drawn (above the message box), and the tutorial step "Circle a place as you write".
- Controls sit with what they act on (17):
  - Signed in with no Artefacts: the rail shows the logo, Upload and the hint. There is no list, no tray and no Timeline.
  - After an upload, the list and the tray appear, and the new Artefact is the first tile.
  - With more Artefacts than fit, the list scrolls and Upload stays put. Folding the list leaves Upload where it was.
  - Folding the Timeline lengthens the list and lowers the tray.
  - "New Thread" expands a Thread, and the tray slides left. Collapsing slides it back. On a narrow window the tray and the expanded Thread don't overlap.
  - A click on a bubble's title expands it. A drag moves it. A click on one of its Insights opens the menu.
  - Expand and Collapse are at the top-right of their frames and show a tooltip.
  - The account menu shows the email and "Sign out", closes on a press elsewhere or Escape, and "Sign out" clears the page.
  - An upload error shows under Upload. "Wait for fCrit to finish, then start another Thread." shows above the tray. "The circle is in your message…" shows above the message box, and fades. An error stays until the next act in that place.
  - The Tab key reaches every one of these controls.
- The message box has a strip of tools, with Send (18):
  - The strip is inside the message box's border, and long text scrolls above it without running under the buttons.
  - Send is greyed in an empty box, live after a letter or a ◯, and greyed again once the box is emptied.
  - Pressing Send sends the message, as Enter does. Shift+Enter makes a new line.
  - Send is greyed while fCrit is replying, and live again after the reply if the box has a message.
  - The Tab key goes from the text to the brush, the highlighter and Send. Space on the brush arms it.
  - Drawing a circle with the brush works as before, and the brush disarms. A sent circle dropped on the strip goes into the message.
  - A draft still comes back on expanding and after a reload.
- Keeping an Insight is deliberate (19):
  - With the highlighter off, selecting a phrase keeps nothing, and Ctrl+C copies it.
  - "Keep as Insight" appears beside the selection, in the user's turn and in fCrit's, and after a double-click on a word.
  - Pressing it keeps the phrase: it is highlighted in the turn, listed on the bubble, and still there after a reload.
  - A press elsewhere removes "Keep as Insight" and keeps nothing.
  - A selection in the message box shows no "Keep as Insight".
  - With the highlighter on, three phrases selected one after another are all kept, and the highlighter is still on.
  - Pressing the highlighter again turns it off, and the next selection keeps nothing.
  - Arming the brush turns the highlighter off. Arming the highlighter turns the brush off. Collapsing the Thread turns off whichever was on.
  - A phrase that overlaps a kept one is refused with "Some of those words are already kept.", both ways.
  - Clicking a kept Insight still opens "Remove this Insight", with the highlighter on or off.
  - The tutorial step "Keep a phrase as an Insight" covers both ways.
- Artefact list tiles show the photo and a name (20):
  - A new upload shows its thumbnail, filling the tile's width at its own proportions, named "Untitled" and its kind.
  - A tall photo and a wide photo give tiles of different heights, and neither is cropped. There is no day label.
  - An Artefact uploaded before ticket 20 shows a thumbnail too.
  - Hovering the name gives it a dashed underline. Clicking the name edits it and does not open the Artefact; clicking the thumbnail does.
  - Enter saves the new name, and so does clicking away. Escape restores the old name, and so does an empty one.
  - A renamed Artefact keeps its name after a reload.
  - Before the migration is applied, tiles say "Untitled" and renaming shows "The name could not be saved." with the old name back.
- Panning stops at the grid's edge (21):
  - Dragging the Insight Canvas as far as it goes, right, left, up and down, stops with the grid's edge at the viewport's edge each time. The grid runs on under the rail and the expanded Thread.
  - Dragging back the other way moves the grid at once, without any dead distance first.
  - Resizing the window while panned to an edge leaves no blank space. So does folding the Timeline while panned to the bottom edge.
  - Opening an Artefact still places it as before.
  - Ordinary dragging in the middle of the grid feels unchanged.
- The Timeline along the bottom of the Insight Canvas has a bar for each day with activity. Clicking a month, dragging across a stretch or dragging an edge narrows the Insight Canvas to what was made or returned to then. It needs an Artefact used on several days.
- The Timeline folds to a thin bar and opens again with the same window (15). The bar names the window in both states ("Everything", "Today only", "Last 2 sittings", or a range) and carries "Today only" and "Show everything". "Today only" with nothing done today shows the bare Artefact; a Thread started then is shown, and a turn sent in it stays in view. In a window that ends before today, sending, keeping an Insight or starting a Thread returns to everything. Coming back to an Artefact with three or more sittings starts folded on "Last 2 sittings", and a turn sent then stays in view; with one or two sittings it shows everything.
- With the stand-in model, a message containing "bad tag" or "bad json" shows the error.

## Recall test (ADR 0001) (done: `scripts/recall-test.mjs`)

Whether the model uses entries from anywhere in the knowledge base, not just its start and end, when the whole of it is in the prompt.

**Runner: `scripts/recall-test.mjs`** (`npm run recall`), logic in `scripts/lib/recall.mjs` (tested in `npm test`), probes in `scripts/recall-probes.json`, results in `docs/recall-test/` (`summary.md`, `results.json`). `--count` and `--estimate` are free.

- Probes: one per entry (90). Each is a designer's description of something seen in a form, without the entry's term or its Plain/Expert wordings. The model replies with the term of the entry that names it, and a hit is an exact match of the term, ignoring case, bold and a trailing full stop. The owner read the probes before the run.
- In-prompt: the whole knowledge base in three orders, with the thirds rotated (A = 1,2,3; B = 2,3,1; C = 3,1,2). Every entry sits once at the start, once in the middle and once at the end. Every probe runs against every order (270 calls), and each order is one cached prefix. Headings and section notes are dropped, so every order reads alike.
- Baseline (ideal retrieval): the correct entry plus two neighbours either side in file order, or the nearest four at the ends of the file (90 calls).
- Passes if no position is more than 5 points below the baseline.

**Run (2026-12-06): passes.** Knowledge base 7,799 tokens as a file; the entries alone, as sent, are 7,352. The system prompt was a short recall-only instruction, not the engine's. Hit rate 100% in the baseline and at the start, middle and end: every one of the 360 calls named the right entry. $1.054 actual (estimate $1.12 to $3.64), about 20 output tokens a call. ADR 0001 is accepted. Limit: both conditions hit the ceiling, so the test shows no loss from position at this size, but it cannot measure a small one. The ten pairs that share ground in the knowledge base (ticket 04) were all told apart. Re-run whenever the knowledge base grows: move `docs/recall-test/results.json` aside first, since `--run` skips calls already saved, and add probes for any new entries. Baseline prompts were sent for caching in this run; the script no longer does, so a re-run costs slightly less.

## Canvas Snapshot rendering (done: `scripts/snapshot-check.mjs`)

Can the model read the tags and circles? On four photos (chair-0004, chair-0010, chair-0001 (small), poster-0001), 27 hand-placed circles were drawn by `server/snapshot.mjs`. For each tag, the model was asked to pick the piece from that photo's piece names. It got no boxes and no clean photo, so this is harder than the engine's setup.

**Result (2026-12-01): 26 of 27 tags read right** (7/7, 7/7, 5/6, 7/7), about $0.057.

- The one miss, chair-0001 M4: the circle marks the front right leg, but its lower edge also takes in the floor runner where the two meet, and the model said floor runner. This was ambiguous circle placement, not a rendering fault.
- Known weak spot: on small features the badge can cover part of what its circle marks (poster M2 on the year numerals, M3 on the signature). Both were still read right.
- No rendering change made.

## Still to define

The Formal Reading.
