# fCrit

fCrit is a reflective dialogue tool for building visual literacy. A designer examines the form of an **Artefact** in conversation with an AI interlocutor, returning to it over time, and maps the language they find, in their own words, onto the **Artefact** itself. The purpose is to equip the designer: each phrase and each discovery pinned to a mark is a visual insight they can carry into their own work the next time they sit down to design, whatever the detail turns out to depict.

## Language

### The artefact and time

**Artefact**:
Any made form brought in by the user (a piece of furniture, a sculpture, a mockup, a poster, a painting) whose form is examined in conversation. fCrit was first built and tested with furniture. The Artefact is the unit the designer returns to: it holds every **Thread** and the **Insight Canvas**. For now an Artefact is shown through a single photo, taken from one point of view. Everything about it, including depth, volume, overlap and what a passage depicts, is read from that picture rather than seen directly, by the user and the interlocutor alike. Each mark still records which image it sits on, so further views (side, detail) can be added later without reshaping anything.
_Avoid_: Image, object, furniture image, project, piece of furniture (when meaning any Artefact)

**Feature**:
Whatever part or quality of the **Artefact**'s form a mark touches. A feature is never recorded or named by the system: designers name features in their own words, and those words change over time. Marks are the only anchors, and marks that overlap are related by where they sit. A Feature is not the same as a part of the **Anatomy**: a part is what a piece is called by convention ("the stretcher"), while a Feature is what the designer is seeing in it ("the held breath under the seat"), which can span several parts or the gaps between them.
_Avoid_: Region, component, tag, named part

**Anatomy**:
The nameable pieces of an **Artefact**, each with a rough box marking where it sits in the photo: the skeleton of what is there. For a chair these are its conventional parts (seat, apron, stretcher, back rail, arm, leg…). For a poster they might be the headline, the illustration and the margin. For a painting they might be a path or a tree, or very little at all if the work is abstract. Expert designers reframe a chair, but they don't reinvent its anatomy. The Anatomy is the stable ground that **Reframes** and the user's own words are built on top of, never replaced by. It lets the AI interlocutor help a beginner find the name of what they circled before they find their own word for it.
The Anatomy is worked out once, when the photo is uploaded, and stored on the server. It is never drawn on the **Insight Canvas**, and the user never sees the Artefact pre-cut into parts. It reaches the AI interlocutor as text alongside the **Canvas Snapshot**, so the interlocutor can read a fresh mark against it and understand what the user is getting at. A part's name enters the conversation only when it helps.
Storing it once rather than working it out on every turn gives:
- **Consistency**: a Thread picked up months later still calls the same piece "the back rail".
- **Easy to test**: each Artefact has one stored result to check.
- **Cheaper**: one model call per photo, not extra work on every turn.
- **Fixable in one place**: if the stored Anatomy is ever wrong, there is one record to fix.
The Anatomy's names are not negotiated. Where a piece has a conventional name, designers, beginners especially, want it right. This is the separation of concerns: the user reframes their formal observations freely, but the part names stay correct. The Anatomy is still an informed observation, not a certainty. In some pieces the parts merge (a stretcher grown out of the leg, an apron that becomes the seat), and drawing a hard line between them would be false. There the interlocutor speaks loosely and still marks: "where the leg runs into the stretcher ◯", "what reads to me as the apron ◯". Naming a piece is always a reading of the picture, so the interlocutor states each name as firmly as it is sure of it: plainly where the piece is clear (a chair leg, a headline), loosely where it is not (a painted shape that might be a figure or a tree, depth read from a photo). Each piece is stored with one of three levels, chosen at upload, so the interlocutor speaks of it the same way on every turn:
- **plain**: named outright ("the leg ◯", "the headline ◯");
- **reads as**: named with a hedge ("what reads to me as the apron ◯", "this seems to be a path ◯");
- **open**: not named at all; the interlocutor marks it and asks, or describes only its form ("this pale vertical shape ◯").
The levels are words, not a numeric score: they map straight onto how a turn is worded, and a model's numeric confidence would look more precise than it is. Where the form blurs the anatomy, the blur is itself worth talking about. When the user calls a part by the wrong name, the interlocutor does not correct them outright. It simply uses the right name while pointing at the same mark ("this apron ◯…"), and the user notices the difference themselves. A different name from the user never changes the Anatomy; the piece keeps both.
The Anatomy is a working one, though: a disagreement about what a piece *is* (whether two parts are one, what a shape depicts) is settled by its level, because the level says how far one photo can settle it:
- on a **reads as** or **open** piece, the user's reading replaces fCrit's. The photo can't settle it and the user may know the real object. The piece is marked as the user's reading, and fCrit's earlier reading is kept underneath. Whether two pieces are one is only as certain as the less certain of them, so this covers a join where just one piece is plain;
- on a **plain** piece, fCrit keeps its reading and makes a Ground move ("show me where you see that join"), never an argument. The shared photo settles it: either the user circles something fCrit missed, after being asked, and the piece changes, or the user sees it themselves, which is a discovery of their own.
_Avoid_: Segmentation, parts list, regions, labels

**Thread**:
One conversation between the user and the AI interlocutor. It belongs to the whole **Artefact**, not to any one Feature, and sits on the **Insight Canvas** as a draggable bubble. The bubble is the only place a Thread is read and written: expanded, it shows the whole conversation and takes the next message, and collapsed, it lists its **Insights**. One Thread is expanded at a time. Expanding another, or pressing the canvas, collapses it back to where it rests. Its turns connect to the features they discuss through their marks, so one Thread can reach many places, the way a pattern does. A Thread can be picked up again at any time, even months later. It records only when it was started. Time is housekeeping, not structure.
_Avoid_: Session, chat, visit

**Turn**:
One thing said in a **Thread**, by the user or by the AI interlocutor. Turns are numbered in the order they were said and are never edited afterwards. A turn's words carry its **Artefact Marks** inline, at the spots where its author put them. While the user is still writing a turn it is a message; it becomes a turn when it is sent and saved.
_Avoid_: reply, post, chat message

**Draft**:
A **Thread**'s unsent work: the message being written, with the circles drawn for it. A Thread has at most one draft. A draft holds no circle that its message does not contain. A message that has been sent stays in its draft until it is saved as a **Turn**. A circle in a draft is not yet an **Artefact Mark**: it becomes one when a turn that uses it is saved. The AI interlocutor never sees a draft.
_Avoid_: unsent turn (a turn is always sent and saved)

**Timeline**:
A filter over the **Insight Canvas** by time: a window with a start day and an end day, or everything at once. The window shows what was made or returned to in it: an **Artefact Mark** if it was drawn or pointed at again (a **Mark Reference**), a **Thread** if it has any turn then, and an **Insight** only if it was kept then. Keeping counts as returning, so an Insight kept in the window brings its Thread and its turn's marks with it. A collapsed Thread lists only the Insights kept in the window, but an opened one always shows its whole conversation. Adding anything (a turn, an Insight, a Thread) returns to showing everything, unless the window takes in today, where the new thing belongs: a window of today alone shows only this sitting's work as it builds up, starting from the bare **Artefact**. A window starting on the first day shows the canvas as it stood at the end day. It steps by day, through days with activity only. It shows how much was done on each day. Empty stretches are squeezed to a narrow gap, so a chair picked up again after months is one step away. It steps by day, not by Thread, because a Thread can be picked up again months later and so has no single time of its own. Coming back to an **Artefact** opens on its last two sittings through today, a sitting being a day with activity, so there is recent material to start from without the whole history. The rest is always one step away, and the Timeline always says what window is in force: a Thread out of view is never lost, only not shown.
_Avoid_: History, log

**Insight Canvas**:
The spatial workspace that shows the **Artefact** and holds the **Artefact Marks** and kept words of both authors. Threads appear on it as collapsed, draggable bubbles. Hovering a turn shows the connections to the marks it made or pointed at. It is the shared understanding of the Artefact: what the user and the AI interlocutor have seen, digested and distilled together, in words pinned to marks. It works as a glossary for this one chair. It never shows what the interlocutor alone sees.
_Avoid_: Canvas (alone), insight window, world

### Language

**Insight**:
A phrase in a **Thread** that the user has highlighted to keep. Highlighting is keeping: there is no separate step to place it on the canvas. Highlighting is always deliberate: selecting words, to copy them for instance, keeps nothing by itself. Its colour shows who wrote the words, not a category. A collapsed Thread shows its Insights as a list, and hovering one draws **Pointers** to the marks of the turn it came from. An Insight records when it was kept, which can be days after its words were said, and it appears on the **Timeline** from that day: keeping is when it joins the shared understanding. Insights carry equal weight: a newer wording sits beside an older one and never supersedes it. An Insight is packed: one word ("noodle-y") can carry several features at once, namely the marks of its turn. A word gathers more features by being said again in a new turn with new marks, never by being dragged onto a mark. The relation that matters is **word → features**, not who quoted whom. Marks never record lineage between each other.
_Avoid_: Highlight (as a separate thing), annotation, label, tag, term

**Formal Vocabulary**:
The established language of formal critique (elements, properties, principles, relationships) that the AI interlocutor draws on and offers to the user as material, never as a correction. It comes mainly from the **Kostellow method**, plus a short supplement for what that method doesn't cover (picture words such as silhouette and overlap, symmetry, repetition, edges, parts merging). It names what is in the form, never what the form means or makes people feel, and it holds no **Style labels**. It lives in `knowledge/formal-vocabulary.md`.
_Avoid_: Correct terms, expert terms, design knowledge (when meaning the words themselves)

**Style label**:
Naming an **Artefact**'s style, period, movement, maker or school ("Bauhaus", "mid-century modern", "Scandinavian", "Art Deco"). The AI interlocutor never uses style labels, not in its own turns and not in answer to a question. fCrit looks only at form: elements, properties and relationships. A style label files the Artefact under a category instead of looking at it, and hands the user a ready-made reading. If the user uses one, the interlocutor treats it like any other word of theirs: it may quote the label back as theirs and asks what in the form makes it look that way to them (a Ground move: "what here ◯ makes it look Scandinavian to you?"). The point is to unpack the label, not to reinforce labelling: the interlocutor never asserts it, builds on it, or offers one of its own. Lettering in the Artefact that spells a label is form like any other piece and may be quoted ("the headline ◯, the word set in heavy capitals"); what is never done is going from that lettering to filing the Artefact under the movement.
_Avoid_: Style, period, movement, era (as things fCrit names)

**Kostellow method**:
Rowena Reed Kostellow's structure of visual relationships: a formal way of looking that names the elements of a form (line, plane, volume, space, value, colour, texture), the properties of a single form (axis, mass, proportion, the accent of a curve…) and, above all, the relationships between forms (dominant, subdominant and subordinate; tension; continuity; contrast). It is the main source of fCrit's **Formal Vocabulary**. Credit the ideas to Kostellow and cite the book that documents them as Hannah (2002); see `docs/appendix.md`, section C.
_Avoid_: Castello or Costello method (misspellings), Hannah method, elements and principles (when meaning this method)

**Formal Reading**:
The AI interlocutor's own description of the **Artefact**'s **Anatomy** in **Formal Vocabulary**. **Anatomy** answers *what and where* ("the arm", "the seat"). Formal Vocabulary answers *how it looks* ("one curvilinear line set against the rectilinear plane of the seat: a contrast of line"). Relationships such as contrast, rhythm and continuity always join two or more parts. The Formal Reading is the interlocutor's first draft, never an answer key. It is never shown to the user as a whole. It surfaces only through the interlocutor's turns, one piece at a time, in reply to what the user is attending to. There it gives the user structured vocabulary to anchor their own inferences in the moment. It becomes shared only when the user keeps those words as **Insights**, and it can be corrected by talking. Unlike the **Anatomy**, it is composed fresh on every turn and never stored: a stored reading would harden into the answer the interlocutor steers toward. Continuity comes instead from the stored Anatomy, which keeps part names stable, and from the **Insight Canvas**, which the interlocutor sees on every turn.
_Avoid_: Analysis, critique, correct reading, "what fCrit sees"

**Reframe**:
Re-voicing a **Feature** in different words, said with the same marks as the earlier wording ("you called it noodle-y ◯; one way designers name that is a continuous curvilinear line ◯"). Either the user or the AI interlocutor can do it, and it is how the interlocutor offers **Formal Vocabulary** beside the user's own word. A Reframe can also come by analogy (a line like handwriting, a rhythm like music), which opens a way in without supplying the answer. A Reframe is an act in the conversation, not a stored link: the new and old wordings are related only by the marks they share, and neither replaces the other.
_Avoid_: Translation, suggestion, rewording

**Move**:
What a turn of the AI interlocutor does. There are seven, each with a purpose and a condition, and the interlocutor picks one per turn. They are never a fixed sequence, and their names are never shown to the user.
- **Ground**: asks what in the form gives the user their word ("what makes this ◯ feel heavy?"), when they have used a word without saying what produces it. It helps the user say more about what they mean.
- **Locate**: asks the user to circle, or to say which part they mean, when their words don't point anywhere clear. When they have named a quality but no place ("it feels heavy"), it offers broad areas to choose between, in words and never with a circle ("more in the upper part, or down towards the floor?"). The choice is a real one: it never gives away which area fCrit has in mind. It gets the user pointing.
- **Hint**: circles one place and asks what the user notices there, without saying what is there or why it chose the place ("have a look here ◯, what do you notice?"). It gives away where to look, never what to see. It gets the user observing.
- **Extend**: asks whether a quality carries somewhere related, when there is a direct formal relation to a mark the user already made. It gets the user thinking relationally.
- **Compare**: sets two of the user's own marks side by side, when they relate (contrast, rhythm, echo). It also gets the user thinking relationally.
- **Reframe**: offers a **Formal Vocabulary** wording beside the user's word and asks whether it fits (see **Reframe**).
- **Answer**: says something plainly, when the user asks a direct question the interlocutor may answer, such as a part's name in the **Anatomy**.
A turn carries at most one questioning intention: one thing it asks the user to look at or do. That intention may take more than one question when each is a step toward the same thing ("where do you see that ring carry on? Could you circle the spot?"); questions with different intentions in one turn pull the user several ways at once. Whether a turn asks at all comes from its Move, never from a quota. Ground, Locate, Hint, Extend and Reframe are questions by nature, so each ends in exactly one questioning intention. Answer says its piece and stops, handing the floor back without a question, unless the answer itself opens something the user is already looking at. It adds nothing the user didn't ask for. Compare may set the two marks side by side and leave the user to look. A question tacked on only to keep the conversation going makes the dialogue feel like an interrogation. Ground comes before Reframe: vocabulary is offered only once the user has said what they are seeing, so it anchors their observation without replacing it. The interlocutor does not do the user's thinking for them, even when asked. The line is whose knowledge it is:
- It **answers** shared, conventional knowledge: part names from the **Anatomy**, what a **Formal Vocabulary** term means (in general, not applied to this chair), and construction the photo plainly shows (hedged where it doesn't).
- It **hands back** what the user is there to build: interpretation ("what's interesting here?"), judgement ("is this good?") and applying vocabulary for them ("what's the formal language of this chair?"). It doesn't refuse. It gives a foothold and turns the question into a move, usually Ground, Locate or Hint, saying once, briefly, why.
- **When the user is vague**, it helps them start looking with a Hint, at any point in a Thread. A message that is already specific never gets one.
  - **When it hints**: straight away when the user asks where to look ("where should I start?", "what's interesting here?") or names only a rough place ("something about the bottom"), where the circle falls within that place. Otherwise it asks once first, with a Ground or a Locate, and hints if the next message is still vague.
  - **Where the circle goes**: where fCrit sees the user's quality most strongly, presented as a place to look and never as the answer. With no quality named, it goes where something happens in the form: a junction, a change of direction, an interruption.
  - **When a Hint gets nothing back**: it stays on that place, with no new circle, and narrows the question to one aspect, offered as a real choice ("follow its edge: does it stay even, or change along the way?"). Another Hint is earned by saying something about this one, however small. Saying the place doesn't interest them counts, and fCrit asks what does catch their eye.
  - **When the narrowed question gets nothing either**: it stops giving clues. It respectfully invites the user to take their time and to begin by circling anything that catches their eye, with no question and no circle of its own. Hints come back only once the user has circled or observed something themselves.
_Avoid_: Question type, strategy, prompt

### Marking things

**Artefact Mark**:
The place on the **Artefact** a turn is about. It is made in exactly one turn by one author (the user or the AI interlocutor) and keeps that authorship and time. A circle just drawn goes into the message being written at once, where the user was writing, and sits inline there ("this ◯ looks like this ◯"). It is on the **Artefact** only while the message contains it: deleting it from the message removes it. A mark that already exists enters a message by being dragged into it, to the spot the user means. The AI interlocutor writes its turns the same way, with Canvas Snapshot tags in the text. A circle just drawn is made by that turn, and an existing one becomes a **Mark Reference**. Words and features are always bound this way, out loud and in the act of speaking. Marks go to words, never words to marks. There is no marking outside a conversation: a circle can be drawn only while a **Thread** is expanded, so each mark is worked through in words as it is made, never collected first and talked over afterwards. Both authors mark with a soft circle, which can take in one feature or a range of local features, such as a junction. A mark is never a fine point or a stroke drawn over the feature. The AI interlocutor marks for two reasons only: to show a formal relation (direct or indirect) to something the user is already attending to, through their marks or their words, or to make a Hint (see **Move**), which says where to look and leaves what is there to the user. Otherwise it asks.
_Avoid_: Freehand highlight, highlight, drawing

**Pointer**:
A plain curved line from words (an Insight or a turn) to the rim of an **Artefact Mark**. Pointers appear only on hover, never at rest. There is one style: whether the mark was made in the words' own turn or referenced from another doesn't change the line, because the hover answers only *which* feature the words are about.
_Avoid_: Line, connector, arrow

**Canvas Snapshot**:
What the AI interlocutor sees of the **Insight Canvas** on its turn. It is one image of the **Artefact** with every **Artefact Mark** drawn on it, whatever the **Timeline**'s window, each mark carrying a short tag (M1, M2…) as a badge on its own rim. With the image comes a text list keyed by those tags: each mark's author, the Thread and turn that made it, and its Insights. Coordinates stay on the server and are used only for drawing.
_Avoid_: Screenshot, canvas state, image (alone)

**Mark Reference**:
A later turn pointing back at an **Artefact Mark** that already exists, in the same **Thread** or another one, instead of drawing a new mark. It is made by dragging that mark into the message. This is how patterns across Threads become visible. Hovering a turn shows both the marks it made and the marks it references.
_Avoid_: Chip, "this part", link
