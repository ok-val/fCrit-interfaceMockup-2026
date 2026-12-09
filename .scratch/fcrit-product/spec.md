Status: ready-for-agent

# fCrit: from mockup to a working product

## Problem Statement

A designer who wants to get better at seeing form has no good partner to look with. Written critique hands them conclusions; style labels file an object under a category instead of looking at it; and the earlier fCrit, built on n8n, repeated the same examples on every chair, so every conversation sounded alike and nothing the designer found stayed attached to the object. The current fCrit repository is an interface mockup only: nothing is saved, no model is called, and there is no way to invite a small group of designers to try it.

The designer needs to bring an **Artefact** (first a chair, later a poster or painting), point at what they see, find words for it in conversation, and keep those words pinned to the places they describe, so that the phrases and discoveries are theirs to carry into their next design.

## Solution

A small invited group of designers signs in by email, uploads a photo of an Artefact, and talks about its form with fCrit, an AI interlocutor that asks rather than tells. The designer circles places on the photo and drags those circles into what they write; fCrit answers the same way, with at most one question per turn, and marks the photo only to show a relation to something the designer is already attending to. fCrit knows the Artefact's **Anatomy** (its nameable pieces, each held as firmly as one photo allows) and draws on the **Formal Vocabulary** of the **Kostellow method**, offering it beside the designer's own words, never as a correction and never as a style label. Phrases the designer highlights become **Insights**, kept on the **Insight Canvas** and tied to their marks. The designer can come back to an Artefact months later, continue any **Thread**, and scrub a **Timeline** to see how their understanding grew.

## User Stories

### Access and cost

1. As the owner, I want to invite each tester from the Supabase dashboard, so that only handpicked designers can use fCrit and model spend stays bounded.
2. As an invited designer, I want to sign in with an email link or a 6-digit code from the same email, so that I can sign in on a different device or when my mail scanner has used up the link.
3. As someone who was not invited, I want to be told plainly that fCrit is invite-only, so that I am not left with a broken sign-in.
4. As the owner, I want a monthly spend limit set in the Anthropic Console, so that the bill can never pass it whatever the code does.
5. As the owner, I want each tester limited to 40 fCrit turns a day, so that one heavy user cannot use up the month's budget.
6. As a designer who reaches the daily limit, I want fCrit to say "Let's pick this up tomorrow", so that I understand what happened instead of seeing a silent failure.
7. As a designer, I want to see only my own Artefacts, Threads and Insights, so that my work stays private.
8. As the owner, I want the Supabase users list to show who was invited, who accepted and when they last signed in, so that I can follow the test ride without extra tooling.

### Bringing an Artefact

9. As a designer, I want to upload a single photo of an Artefact, so that I can start looking at it with fCrit.
10. As a designer, I want to upload any made form (a chair, a sculpture, a mockup, a poster, a painting), so that fCrit is useful beyond furniture.
11. As a designer, I want my photo accepted whatever its format or size, so that I don't have to prepare it first.
12. As a designer, I want fCrit to work out the Artefact's Anatomy once when I upload, so that part names stay the same every time I come back.
13. As a designer, I want never to see my Artefact pre-cut into parts, so that the system does not decide what the features are before I have looked.
14. As a designer, I want a list of my Artefacts to return to, so that I can pick up where I left off.

### Marking and talking

15. As a designer, I want to draw a soft circle on the Artefact around what I am looking at, so that I can point without having to name it first.
16. As a designer, I want a circle to take in one feature or a range of nearby features, such as a junction, so that I can point at what lies between parts.
17. As a designer, I want to drag a circle into my message at the spot where I mean it ("this ◯ looks like this ◯"), so that my words and the places they describe are bound as I speak.
18. As a designer, I want to drag an existing circle, from this Thread or another, into a new message, so that I can return to a feature without drawing it again.
19. As a designer, I want fCrit's turns to carry circles inline in the same way, so that I can see exactly which place each of its words is about.
20. As a designer, I want fCrit to draw a new circle only to show a relation to something I have already circled or mentioned, so that it never leads my looking.
21. As a designer, I want fCrit to ask at most one question per turn, so that the conversation stays focused and easy to answer.
22. As a designer who says "I like this" about a circle, I want fCrit to ask what about it gives me that feeling, so that I say more about what I am seeing before any vocabulary arrives.
23. As a designer whose words don't point anywhere clear, I want fCrit to ask me to circle or say which part I mean, so that I start pointing.
24. As a designer, I want fCrit to ask whether a quality I named carries somewhere related, so that I start thinking in relationships between forms.
25. As a designer, I want fCrit to set two of my own circles side by side when they relate, so that I notice contrast, rhythm or echo myself.
26. As a designer who has said what I see, I want fCrit to offer a Formal Vocabulary wording beside my own word and ask whether it fits, so that I gain structured language without losing my own.
27. As a designer, I want fCrit sometimes to reframe by analogy (a line like handwriting, a rhythm like music), so that I find a way in without being handed the answer.
28. As a designer, I want fCrit to tell me a part's conventional name when I ask, so that I can talk about the Artefact accurately.
29. As a designer, I want fCrit to explain what a Formal Vocabulary term means in general when I ask, so that I can decide for myself whether it applies.
30. As a designer who asks "is this good?" or "what's interesting here?", I want fCrit to give me a foothold and turn the question back into looking, briefly saying why, so that the judgement and the interpretation stay mine.
31. As a designer who is stuck after being asked to point twice, I want fCrit to offer one observation of its own, related to something I have already touched, so that the conversation can move again.
32. As a designer who calls a part by the wrong name, I want fCrit to use the right name on the same circle without correcting me, so that I notice the difference myself.
33. As a designer who uses a style label, I want fCrit to ask what in the form makes it look that way to me, so that I look at the form instead of filing it under a category.
34. As a designer, I want fCrit never to name a style, period, movement, maker or school, so that its reading is only about form.
35. As a designer, I want fCrit to name a piece plainly where the photo is clear and loosely where it isn't, so that I know how sure it is without seeing a number.
36. As a designer who knows the real object, I want my reading of a "reads as" or "open" piece to replace fCrit's, so that what I know about the object counts for more than one photo.
37. As a designer who disagrees with a "plain" piece, I want fCrit to ask me to show where I see it rather than argue, so that the shared photo settles it and anything I find is my own discovery.
38. As a designer who uses my own name for a piece, I want both names kept, so that my word stays mine while the conventional name stays available.
39. As a designer, I want fCrit's wording to follow my Artefact rather than repeat the same phrases on every chair, so that each conversation is about what is in front of me.
40. As a designer, I want fCrit to be clear that depth, volume and what a passage depicts are read from one photo, so that its observations are honest about what one viewpoint can show.

### Keeping words

41. As a designer, I want to highlight a phrase in a Thread to keep it as an Insight, with no separate step, so that keeping is as quick as noticing.
42. As a designer, I want to keep phrases fCrit said as well as my own, with colour showing who wrote them, so that I can collect useful vocabulary from both of us.
43. As a designer, I want an Insight tied to all the circles of the turn it came from, so that one word can carry several features at once.
44. As a designer, I want to hover an Insight and see Pointers to the circles it is about, so that I can see which features the words describe.
45. As a designer, I want a newer wording to sit beside an older one, never replacing it, so that I can see how my language changed.
46. As a designer, I want a word I use again in a new turn with new circles to gather those features too, so that my vocabulary grows by use.
47. As a designer, I want an Insight to record when I kept it, so that the Timeline shows when it joined my understanding.

### The Insight Canvas, Threads and Timeline

48. As a designer, I want the Artefact, my circles and my kept words on one spatial workspace, so that it works as a glossary for this one Artefact.
49. As a designer, I want each Thread shown as a draggable bubble on the canvas, so that I can arrange my conversations spatially.
50. As a designer, I want a collapsed Thread to show its Insights as a list, so that I see what it produced at a glance.
51. As a designer, I want to expand a Thread and hover any turn to see Pointers to the circles it made or referenced, so that I can trace words back to features.
52. As a designer, I want Pointers to appear only on hover and in one plain style, so that the canvas stays calm at rest.
53. As a designer, I want to start several Threads on one Artefact, so that I can follow different lines of looking.
54. As a designer, I want to continue any Thread at any time, even months later, so that my looking can resume where it stopped.
55. As a designer, I want to set a window of time on the Timeline (a month, or any stretch of days), so that I can see what I was looking at then, including older circles and Threads I returned to.
56. As a designer returning after months, I want the Timeline to show how much I did each day and to squeeze empty stretches, so that my last session is one step away.
57. As a designer, I want the Timeline to be optional, so that I never need it to find or continue a Thread.
58. As a designer, I want the canvas never to show what only fCrit sees, so that everything on it is understanding we share.

### Testing and research

59. As the owner, I want to run the Anatomy pass on test photos and review the boxes and levels against my own answer key, so that I can judge it before it reaches testers.
60. As the owner, I want to run the eight engine scenarios on several very different photos and mark each turn pass or fail on a review page, so that I can judge fCrit's moves before testers see them.
61. As the owner, I want the scenario script to check the mechanical rules automatically, so that my review time goes to judgement.
62. As the owner, I want every paid test run to state its expected cost first, so that I approve spending before it happens.
63. As the owner, I want a recall test that settles whether the whole knowledge base can sit in the prompt, so that ADR 0001 is accepted or replaced on evidence.
64. As a researcher, I want the Formal Vocabulary credited to Kostellow and cited as Hannah (2002), so that the work's attribution is accurate.

## Implementation Decisions

### Stack

- Vite with vanilla JS for the interface, deployed on Vercel. The existing mockup (freehand circle drawing, dragging chips into the message, highlighting phrases, the pannable canvas) is the starting point, wired to real data rather than rewritten.
- Vercel serverless functions for all server work. A single-agent engine replaces the n8n workflow.
- Supabase for authentication, Postgres and photo storage (ADR 0002). Row-level security ensures each designer sees only their own Artefacts.
- The Anthropic SDK, currently with Claude Opus 5.5, using structured outputs for every model reply. The model choice is a single setting.

### Modules

- **Photo intake**: accepts any common image format and size, re-encodes it as a JPEG with the long edge capped at 1024 px (below the API's own resize threshold, so boxes the model returns are in the same pixel frame it saw), stores it, and records its width and height. Some test files named `.jpg` were PNGs, so the format is detected from the content, not the name.
- **Anatomy pass**: one model call per photo at upload. Returns the Artefact's kind with a level, and a list of pieces. Already built and tested as a script on ten photos; the production version wraps the same instructions and schema. Piece shape (from the script):

  ```
  artefact: { kind, level }
  pieces: [{ id: "P1", name, level: "plain" | "reads as" | "open",
             box: { x1, y1, x2, y2 },     // pixels in the normalised photo
             merges_with: ["P4"],         // pieces it is continuous with
             note }]                      // why it is less than plain
  ```

  Each stored piece can also hold the user's reading and the user's own name for it, with fCrit's original reading kept underneath. The script showed `merges_with` is not always reciprocal; the stored form should make it symmetric.
- **Canvas Snapshot renderer**: draws every Artefact Mark as a soft circle on the photo, each with a short tag (M1, M2…) as a badge on its rim, and builds the text list keyed by those tags (each mark's author, the Thread and turn that made it, its Insights). Coordinates stay on the server.
- **Engine**: builds one fCrit turn. The instructions state rules in plain words with no sample dialogue (ADR 0004): the six Moves with their purposes and conditions, at most one question per turn, Ground before Reframe, the Answer boundary (answer shared knowledge, hand back interpretation and judgement with a foothold, one observation when stuck), how firmly to speak of a piece at each level, disagreements settled by level, recast rather than correct, no style labels, mark only in relation to what the user is attending to. The whole knowledge base sits in the cached part of the prompt (ADR 0001, accepted after the recall test). Per turn it adds the stored Anatomy as text, the Canvas Snapshot image and list, the Thread so far, and the user's message with its inline marks. The **Formal Reading** is composed fresh on every turn and never stored.
- **Turn endpoint**: the Vercel function a signed-in designer calls to send a message. It checks the invite (via the session), counts that user's fCrit turns since midnight against the daily limit, saves the user's turn and marks, calls the engine, validates the reply, turns new-mark boxes into soft circles a little larger than the box, saves fCrit's turn and marks, and returns the turn.
- **Interface**: the Insight Canvas with the Artefact, circles, Thread bubbles (collapsible to their Insight list), inline marks in messages, highlighting to keep, Pointers on hover, and the Timeline.

### Engine turn contract

The model returns:

```
{ "text": "...{M3}...{N1}...",
  "new_marks": [{ "id": "N1", "box": [x1, y1, x2, y2] }] }
```

`{M#}` refers to an existing mark by its Canvas Snapshot tag; `{N#}` is a circle the turn makes, whose box is in pixels of the normalised photo. The turn endpoint resolves every tag to a stored mark and rejects a reply with a tag that resolves to nothing. If placement tests show drift, fallback 1 is sending the box centre to a segmentation model as a single click to tighten it (never shown as pre-cut regions); fallback 2 is asking the user to circle.

### Data

Entities, all owned by one designer:

- **Artefact**: owner, normalised photo and its size, the stored Anatomy, created time. Each mark records which image it sits on, so further views can be added later without reshaping anything.
- **Thread**: belongs to an Artefact; records only when it was started.
- **Turn**: belongs to a Thread; author (user or fCrit), text with inline mark references, created time.
- **Artefact Mark**: belongs to an Artefact and image; made in exactly one turn by one author; soft-circle geometry; created time. Marks record no lineage between each other.
- **Mark Reference**: a turn pointing at an existing mark (the many-to-many between turns and marks it did not make).
- **Insight**: the kept phrase (its span in a turn), the turn it came from, who wrote the words, and when it was kept.

The daily limit counts fCrit turns per user since midnight. The Timeline is computed from created and kept times; it needs no table of its own.

### Access

Invite-only sign-in (ADR 0003): the owner invites from the Supabase dashboard; returning sign-in uses an email magic link with a 6-digit code in the same email; public sign-up is closed. Supabase's built-in email sender is enough for a handful of testers.

## Testing Decisions

A good test checks behaviour someone outside the module can observe, never how the module does it internally. Two seams only:

- **The engine** (judgement, against the real model). In: photo, stored Anatomy, Canvas Snapshot, Thread so far, user message with marks. Out: one turn in the contract above. Tested by the eight scenarios in `docs/test-plan.md` (I like this; wrong part name; is this good; what is this called; style label; stuck; contradicting a plain piece; contradicting a reads-as piece), each on about four very different photos. A script checks the mechanical rules (valid JSON, every tag resolves, exactly one question, new marks near or related to the user's marks, no style labels, vocabulary present in the knowledge base); the owner marks each turn pass or fail on a review page; the anchoring check compares wording across photos. The Anatomy pass and the recall test run at the same level. Every paid run states its expected cost and is approved first. No model grades another.
- **The turn endpoint** (behaviour, with the model faked). Free automatic tests with a stand-in model: the daily limit returns "Let's pick this up tomorrow"; uninvited users are refused; a designer cannot read another's Artefacts; every tag in a saved turn resolves to a saved mark; a malformed model reply fails visibly and saves nothing for fCrit's turn; new-mark boxes become saved circles.
- **The interface** is checked by the owner in the browser, with no automated tests at this stage.

Prior art: the Anatomy pass script and its review page (normalise photos, call the model with a schema, save JSON, overlay boxes on the photos for review) are the pattern for the engine scenario runner. There are no existing automated tests in the repo.

## Out of Scope

- More than one photo per Artefact (side or detail views). The data shape allows it later.
- Google sign-in, open sign-up, and a dedicated email service; all can be added later through Supabase.
- Pre-segmenting the Artefact on screen, and segmentation-model placement unless placement tests show drift.
- Lineage between marks, and solid versus dashed Pointers.
- Style labels in any form.
- Furniture-only additions to the knowledge base: material and the body are left out on purpose; ground contact is the first candidate for a general entry once testing shows the gap.
- A stored Formal Reading.
- A model grading fCrit's turns.
- Automated interface tests.
- Graphic designers as a user base: the build is general, but the first test ride is with furniture designers.

## Further Notes

Build order, risk first, matched to the owner's API credit:

1. Anatomy pass: done as a script.
2. One engine turn as a local script, run on the photos that already have an Anatomy; fits a small credit.
3. Recall test, once the larger credit is available; if it fails, only how the knowledge base is loaded changes.
4. A tracer bullet on Vercel: upload, circle, type and get one turn back in the existing interface, no sign-in.
5. Supabase, invite-only sign-in and the daily limit; saving starts here.
6. The rest of the interface: Thread bubbles and their Insight lists, keeping Insights, Pointers, the Timeline.

Still to define in the test plan: whether the model reads the Canvas Snapshot's tags and circles reliably, and how the Formal Reading is judged. The 40-turn limit is a placeholder until the real cost per turn is measured; the Anatomy pass cost about three cents a photo. The knowledge base's token count should be checked with the real tokenizer. The throwaway prototypes (highlight and threads) should move to a `prototype/` branch with their verdicts.

Domain language: `GLOSSARY.md`. Decisions: `docs/adr/`. Research notes and attribution: `docs/appendix.md`.
