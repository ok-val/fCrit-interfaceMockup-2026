# 03: One engine turn, and the eight-scenario runner

**What to build:** A local script that produces one fCrit turn. In: the photo, its stored Anatomy, the Canvas Snapshot, the Thread so far, and the user's message with inline marks. Out: a turn in the agreed contract:

```
{ "text": "...{M3}...{N1}...",
  "new_marks": [{ "id": "N1", "box": [x1, y1, x2, y2] }] }
```

The instructions state rules in plain words with no sample dialogue (ADR 0004): the six Moves, one question per turn, Ground before Reframe, the Answer boundary, speaking of a piece as firmly as its level, disagreements settled by level, recasting rather than correcting, no Style labels, marking only in relation to what the user is attending to. The whole knowledge base sits in the cached part of the prompt. A scenario runner plays the eight scenarios in the test plan on about four very different photos and builds a review page where the owner marks each turn pass or fail.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] One turn can be produced from the command line for a chosen photo and scenario.
- [ ] The runner checks automatically: valid turn JSON; every tag resolves to a real or new mark; exactly one question; every new mark sits near or relates to a mark the user made; no Style labels; any Formal Vocabulary used appears in the knowledge base.
- [ ] The review page shows each turn with its circles drawn on the photo, the automatic check results, and a pass/fail control for the owner.
- [ ] The same scenario on different photos can be compared side by side (the anchoring check).
- [ ] Expected cost is stated and approved before any paid run (estimate $0.80–1.20 for 32 turns); the actual cost per turn is reported.
- [ ] Results that change the test plan or the instructions are recorded.
