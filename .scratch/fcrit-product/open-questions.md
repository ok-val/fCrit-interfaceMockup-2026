# Open questions

Questions to settle later. None blocks the work so far. When one is settled, record the answer where it belongs (the ticket, `GLOSSARY.md` or an ADR) and remove it from here.

## From ticket 10: Keeping Insights, with Pointers

1. **Should removing an Insight delete it for good?** (raised 2026-12-06)
   - **Today:** clicking an Insight offers "Remove this Insight", which deletes it with no trace. The ticket didn't cover removal; it was added because highlighting keeps at once, so a slip of the mouse would otherwise stay and reach fCrit.
   - **Alternative:** hide it but keep the record, if removed Insights matter for the research or the Timeline (ticket 12).

2. **Should kept phrases be able to overlap?** (raised 2026-12-06)
   - **Today:** they can't. With "line" kept, highlighting "continuous curvilinear line" in the same turn is refused until "line" is removed, which loses when "line" was kept. That strains "a newer wording sits beside an older one".
   - **Alternative:** allow it, which means drawing nested highlights.

3. **How should an Insight read when its phrase runs across a circle?** (raised 2026-12-08, by Val while using the highlight)
   - **Today:** the highlight skips the ◯ in the turn, and the phrase listed in the collapsed Thread's bubble comes out hard to read, because the words on either side of the circle run together.
   - **Options:** (a) show the ◯ in the bubble's phrase too, at its place, so the phrase reads as it does in the turn; (b) leave the ◯ out but make the phrase read cleanly without it (a gap or a mark of omission). Val leans toward the phrase mirroring the turn, and does not require the circle itself to be repeated.

## From the button placement pass (grilling, 2026-12-08)

1. **Does a highlighter that stays on cause Insights kept by accident?** (raised 2026-12-08)
   - **Decided for now:** the highlighter tool stays armed until it is pressed again, so a designer can keep several phrases in a row. This is Val's hunch about what is intuitive.
   - **The risk:** a designer who forgets it is on selects text to copy it and keeps an Insight. The brush, by contrast, disarms after one circle.
   - **To test:** watch for accidental Insights in user sessions.
   - **Alternative:** disarm after one Insight, as the brush does.

## From the turn-text module (architecture review, candidate 2)

1. **Should a non-breaking space in a turn count as white space in an Insight's phrase?** (raised 2026-12-07)
   - **Today:** the database treats it as a letter. Highlighting `the[NBSP]long curve[NBSP]` stores the phrase with those characters kept, where an ordinary space would be trimmed and collapsed to "the long curve". Measured in the test database (PGlite); not checked on the live Supabase database.
   - **Who it touches:** only fCrit's turns, and only if the model writes that character. A user's message has it changed to an ordinary space before sending.
   - **Decided for now:** the turn-text module gives the database's answer, so the page and a reload agree.
   - **Alternative:** treat it as white space in both, which needs a new migration for `span_words`.

2. **Should empty braces in a turn stop a highlight?** (raised 2026-12-07)
   - **Today:** if fCrit writes `{}` in a turn, it shows as plain text, but a highlight that starts or ends between the two braces is refused with "That phrase starts or ends inside a mark." The database and the turn-text module both do this.
   - **Who it touches:** only fCrit's turns; a user's typed braces become parentheses.
   - **Alternative:** count only braces with something inside them as a mark, which needs a new migration for `keep_insight`.

## From the draft module (architecture review, candidate 3)

1. **Can a circle exist without a message that contains it?** Val's intention is that every circle is paired with words: no circle without a message to hold it. What is built is looser in two ways.
   - **Before the message:** the brush works in an expanded Thread with an empty message box, and can be used several times, so circles can be drawn before any word is written.
   - **After the message:** a circle drawn and never dragged in stays on the photo after the message is sent, comes back on every expand and reload, and can't be removed except by signing out. The same holds for a circle dragged in and then deleted from the text. Ticket 14 accepted this ("a draft with its circles, including one drawn and not yet dragged in … returns on expanding").
   - **What does hold:** a circle can be drawn only while a Thread is expanded, each one belongs to that Thread's draft, and one that no saved turn uses is never sent to the server, so fCrit never sees it and it is never an Artefact Mark.
   - **Options:** (a) leave it; (b) when a message is saved, drop every circle left in its draft, so none outlives the message it was drawn for; (c) put a new circle straight into the message at the caret, so there is no unplaced circle at all (changes the drag gesture the glossary describes); (d) let the brush work only once the message has words.
   - **Val's intention (2026-12-08):** option (c). A circle just drawn goes into the message box by itself, at once. Dragging is only for a mark that already exists, which makes a Mark Reference. A message that is one circle and no words is fine: it can answer fCrit's question by itself. This is not what is built: today a new circle appears on the photo only, and the page says "Drag the circle into your message, where you mean it."
   - **Still to decide when it is built:** where the new circle lands (at the caret, or at the end of the message if the box has no caret); what happens to a circle whose ◯ is then deleted from the message (Claude's suggestion: it leaves the photo too, so no circle is ever outside its message); and the sentence in the glossary's **Artefact Mark** entry, "A mark enters a turn by being dragged from the Artefact into the message being written", and the one in **Draft** about a circle the message does not yet contain, which both change.
   - **Decided for now:** the draft module keeps today's behaviour. Building (c) is its own change after the module lands.
   - **Settled (2026-12-08):** ticket 16 (`issues/16-a-new-circle-goes-into-the-message.md`) holds the decisions. The circle lands at the caret's last place, or at the end of the message. It leaves the Artefact when its last ◯ leaves the message, and comes back if the ◯ does. The glossary's **Artefact Mark** and **Draft** entries are reworded. Old unplaced circles are dropped.

## From the Hint move (grilling, 2026-12-17)

1. **Should fCrit have a didactic move: an exercise with options, marked on the Artefact?** (raised 2026-12-17, by Val)
   - **The idea:** fCrit asks a question and offers options for the user to choose from, while making marks on the Artefact. Val's examples: "Do you think this area is similar to this area?", "Do you think this feature is similar to this feature?"
   - **It also covers relation and contrast exercises:** for instance, when the user feels the chair is heavy, fCrit circles a place that feels light, so they find the heavy one by comparison. This was considered for Hint and moved here: a Hint circles the place fCrit sees the quality in most strongly.
   - **Decided for now:** noted, not built. Val's remark: it can make interacting with fCrit feel more didactic.
   - **What exists today:** Compare sets two of the user's *own* marks side by side, and Extend asks whether a quality carries from the user's mark to a related place. Neither lets fCrit propose both places itself.
   - **To decide then:** whether the options are only words and circles in the turn, or something the user can press; and whether fCrit may choose both places, or one must be the user's.

2. **What are fCrit's first principles?** (raised 2026-12-17, by Val)
   - **To settle in `docs/brainstorm/concept.md`,** which now holds the current wording (2026-12-18). Below is where it started.
   - **Val's starting point:** fCrit helps the user form the habit of taking their time to observe something closely, and of making their observation as specific as possible. It is a partner in that, and in discovering new aspects of the Artefacts they bring. The user has to come in and be active.
   - **Where it already applies:** Hint stops giving clues after two that the user hasn't used (`GLOSSARY.md`, Move).
