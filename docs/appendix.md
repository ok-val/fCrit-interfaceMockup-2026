# Appendix: side notes for a later research report

Side notes recorded during design. These are not decisions: those live in `GLOSSARY.md` and `docs/adr/`.

## A. Existing methods for placing marks on an image, and why fCrit doesn't pre-segment the Artefact on screen

**Question:** when the AI interlocutor draws a new circle on the Artefact, how does it say where? We considered methods that already exist.

### Methods considered

- **Set-of-Mark prompting** (Yang et al., 2023, arXiv:2310.11441). Overlay numbered regions on an image and let a vision-language model answer by number. fCrit already uses this idea for existing marks: the **Canvas Snapshot** draws each Artefact Mark with a tag (M1, M2…) on its rim, and the model refers to marks by tag. It does not cover placing *new* circles.
- **Segment Anything: SAM, SAM 2, SAM 3** (Kirillov et al., 2023, arXiv:2304.02643; Ravi et al., 2024, arXiv:2408.00714; SAM 3, Meta, 2025). A foundation model that cuts out a region from a click, a box or (SAM 3) a text prompt. Pre-cutting the Artefact with SAM and letting the model pick numbered regions is Set-of-Mark plus SAM.
- **Open-vocabulary detectors** such as Grounding DINO (Liu et al., 2023, arXiv:2303.05499) and OWL-ViT (Minderer et al., 2022, arXiv:2205.06230). These find a named thing and return a box. They need the thing to have a name first.
- **The model giving coordinates directly.** Current Claude models are trained to output pixel coordinates (computer use relies on it). The model returns a rough box, and the server turns it into a soft circle a little larger than the box.

### Why SAM-style on-screen pre-segmentation is the wrong fit

1. **Part bias.** SAM is strong at objects and parts (a leg, a seat). The features designers attend to are often *between* parts: a junction, the void under a seat, one curve carrying into another, a rhythm of slats. SAM handles these poorly.
2. **Pre-cutting leads the looking.** If the Artefact is shown already divided into regions, the system has decided what the features are before anyone has looked. This conflicts with two rules: Features are never recorded or named by the system, and the interlocutor never leads the looking.
3. **Over-precision.** fCrit's marks are deliberately soft circles that can take in a range of local features. A tight segmentation outline would only be blurred back into a circle.
4. **Infrastructure.** Running segmentation needs a GPU or a paid inference service, plus an extra step on every upload. That is too much for a small Vercel and Supabase stack.

### Where it landed

- New circles: the model gives a rough box, and the server draws a soft circle.
- Fallback 1: if placement tests show drift, send the centre of the model's box to SAM as a single click to tighten the position. This is still never shown as pre-cut regions.
- Fallback 2: the interlocutor asks the user to circle.
- **The reversal.** The user is not shown a pre-cut Artefact, but the interlocutor does hold a structured understanding of the chair's parts: the **Anatomy**, worked out once at upload, stored, and never drawn (see `GLOSSARY.md`). The reasoning: expert designers reframe a chair, but they don't reinvent its anatomy, and beginners need the conventional names before they find their own words. So the rule is against *visible* pre-segmentation, not against the model knowing the parts.

_Citations were written from memory. Check them before using them in a report._

## B. The design session as a model of fCrit: building a glossary together

While designing fCrit, the designer and an AI coding agent built `GLOSSARY.md` together, one question at a time. Partway through, we noticed that this process is the same thing fCrit asks of a designer and a chair.

| Designing fCrit together | An fCrit session |
|---|---|
| The project: an early interface that was "all over the place" | The chair the user brings |
| The agent's first read of the old n8n backup and SQL: useful, but faulty in places | The AI interlocutor's first draft of the chair: its **Anatomy** and **Formal Reading** |
| The agent asks one question at a time and recommends, instead of handing over a design | The interlocutor asks instead of leading the looking |
| `GLOSSARY.md`: terms that settle in conversation, visible to both, corrected inline | The **Insight Canvas**: words both authors keep, pinned to marks |
| Rejected terms kept under _Avoid_ | Earlier wordings sitting beside newer ones, never replaced |

**Observations**

1. **Neither side owns the understanding.** The designer knew the intent and the agent knew the patterns. The glossary became a third thing that both edit and both trust, which neither could have written alone. In fCrit, the interlocutor's reading is a first draft. The shared understanding is what grows *between* the two authors.
2. **Humans don't hold the whole glossary in their heads.** The designer co-wrote `GLOSSARY.md` and still couldn't recall all of it. People, and creatives especially, work by reference, inference and abduction in the moment more than by deduction from a complete record. So being able to inspect the interlocutor's whole reading matters less than having the right piece of structured vocabulary offered at the moment the user reaches for a word. The vocabulary anchors the creative inference without making it.
3. **That is why the interlocutor's understanding stays behind the curtain.** The Formal Reading surfaces only through the interlocutor's turns, one piece at a time, in reply to what the user is attending to. It becomes shared only when the user keeps those words. The designer reinterpreted the project by watching how the agent processed the glossary. A fCrit user reinterprets the chair by hearing how the interlocutor names what they circled.
4. **What is worth seeing is what was seen together.** The question is not "what does fCrit see in this chair" (one party's view). It is "what have the user and fCrit together seen, digested and distilled about this chair". That is the Insight Canvas: a glossary for one chair, whose entries are words and whose definitions are marks.
5. **Where the analogy stops: anatomy is not negotiated.** In the design session every term was open to negotiation. In fCrit, the **Anatomy** is not. Furniture parts have correct names, and designers, beginners especially, want them right. Formal observations are reframed and negotiated, while the anatomy stays correct. The interlocutor never corrects the user outright. It simply uses the right part name while pointing at the same mark ("this apron ◯…"), and the user notices the difference themselves.

## C. Source of the Formal Vocabulary: Rowena Reed Kostellow, via Hannah (2002)

**Reference:** Hannah, G. G. (2002). *Elements of Design: Rowena Reed Kostellow and the Structure of Visual Relationships*. Princeton Architectural Press. ISBN 978-1-56898-329-5. A local copy is in `.references/`.

**Who to credit for what:**
- **The method is Rowena Reed Kostellow's.** She taught three-dimensional design at Pratt Institute for decades and developed, with Alexander Kostellow, a sequenced foundation in the "structure of visual relationships". She received an NEA grant in 1982 to write it up, but died in 1988 before she could.
- **The book is Gail Greet Hannah's.** She is its author, not its editor. At the request of the Rowena Reed Kostellow Fund, she reconstructed the method from the notes and recollections of Kostellow's students and colleagues and from tapes of her teaching (book's Introduction and Acknowledgments).
- **In writing:** attribute ideas to Kostellow and cite the book as Hannah (2002) with page numbers, e.g. "Kostellow's notion of tension between axes (Hannah, 2002, p. 64)".

**Why it was chosen.** The earlier knowledge base used generic, largely two-dimensional design elements (line, shape). Kostellow's vocabulary is built for three-dimensional form, and it centres relationships between parts (dominant, subdominant and subordinate; tension; continuity), which fits how fCrit's interlocutor reframes and compares. The working extraction is `docs/references/kostellow-vocabulary.md`. It is all paraphrase, with printed page numbers.

**Known gaps for furniture.** The book has no terms for symmetry, repetition and spacing, edges and thickness, ground contact, visual weight, parts merging, single-view terms (silhouette, profile), material, the body, or style. The supplement in `knowledge/formal-vocabulary.md` (not attributed to this source) fills symmetry, repetition, edges, parts merging, visual weight and single-view terms. Ground contact is the first candidate to add, as a general entry rather than a furniture one, once testing shows fCrit lacking words for it. Material and the body are left out on purpose: material is read from a photo, so it is always an interpretation, and the body brings in use and comfort, which goes beyond form. Style is left out as well (see GLOSSARY, Style label).
