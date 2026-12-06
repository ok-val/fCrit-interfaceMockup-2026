# 04: Recall test (ADR 0001)

**What to build:** The positional recall test that decides whether the whole knowledge base can stay in the prompt. Each target concept is placed at the start, middle and end of the knowledge base; at today's size the in-prompt hit rate must be within 5 points of an ideal-retrieval baseline (the correct entry plus four neighbours) at every position. The knowledge base's token count is checked with the real tokenizer at the same time.

**Blocked by:** 01. It also waits on the owner's larger API credit becoming available.

**Status:** ready-for-agent

- [x] The knowledge base's real token count is recorded.
- [x] The test design and its expected cost are stated and approved before any paid run.
- [x] Hit rates per position, in-prompt and baseline, are recorded.
- [x] ADR 0001 is set to accepted if it passes; if it fails, the result and the move to retrieval are recorded in a new ADR.

## Comments

**2026-12-01 (agent, from 03):** The knowledge base measured 7,799 tokens on the real tokenizer during 03 (`docs/test-plan.md`), against the "about 5k" in ADR 0001. Open for the owner: run the recall test at this size, or trim `knowledge/formal-vocabulary.md` first? The first box stays open until the count is taken again as part of this test.

**2026-12-06 (agent):** Proposed design, waiting on the owner's approval. Nothing paid has run.

- Size: the knowledge base is still 7,799 tokens (free token-count endpoint, today). Recommendation: run at this size. It is what the engine sends now, and passing at 7.8k also covers a trimmed version later.
- Probes: one per entry, 90 in all. Each is a short description of something seen in a form, in a designer's words, without the entry's term or its Plain/Expert wordings (e.g. Tension: "the two legs come very close at the top but never meet, and the gap between them feels charged"). The model is asked which knowledge-base entry names it and replies with the entry's term. A hit is an exact match, so no model grades another. The agent drafts the probes in `scripts/recall-probes.json`, and the owner skims them before the run, mainly for probes that two entries could fairly answer (Flow vs Visual continuity, Tension vs Surface tension, Contrast vs Complementary).
- In-prompt condition: the whole knowledge base in a cached prompt, in three orders. Each order is rotated by a third, so every entry sits once in the first third (start), once in the middle third and once in the last third. That is 270 calls, and each order is one cached prefix.
- Baseline (ideal retrieval): only the target entry plus its four neighbours in file order (two before, two after, shifted at the ends), 90 calls.
- Passes if the in-prompt hit rate is within 5 points of the baseline at each of the three positions. Misses are listed with the entry the model picked.
- Model as the engine: claude-opus-5-5, effort medium.
- Expected cost: about $1.30 to $3.80 (input about $0.90 with caching; output 50 to 400 tokens a call, thinking included). The script's `--estimate` gives the exact figure before the run.
- Alternative, stricter placement: move each target to the very first, exact middle and very last entry, leaving the rest in file order. No prompt is shared, so caching doesn't help: about $9 to $12. Not recommended. Within 8k tokens, thirds catch a middle dip just as well.
- Automatic tests (free, `npm test`) at one seam, `lib/recall.mjs`: the orders put every entry once in each third; the baseline holds the target and four neighbours; scoring and the pass verdict on worked examples. The paid script `scripts/recall-test.mjs` has no tests of its own.

**2026-12-06 (owner):** Design approved: run at 7,799 tokens; the owner reads the 90 probes before the paid run; expected cost about $1.30 to $3.80.

**2026-12-06 (agent), how the three orders work (for the report):** Split the 90 entries into thirds in file order: third 1 is entries 1–30, third 2 is 31–60, third 3 is 61–90. Each order is a rotation, with each third moving forward one slot:

| | Start | Middle | End |
|---|---|---|---|
| Order A | 1 | 2 | 3 |
| Order B | 2 | 3 | 1 |
| Order C | 3 | 1 | 2 |

Each column holds every third exactly once, so every entry sits once at the start, once in the middle and once at the end. Inside a third, entries keep their file order. A swap such as B = 2,1,3 would not work: third 3 would sit at the end in both A and B and never in the middle. Every probe runs against all three orders (90 × 3 = 270 calls). There are only three versions of the list, so each is cached once and reused for its 90 calls, which keeps the cost low. The baseline is 90 more calls. Each gets only the correct entry plus the two before and two after it in file order. At the ends of the file, where an entry has no two neighbours on one side, the nearest four are used instead (the first entry gets the next four).

**2026-12-06 (agent):** Built, not yet run. `npm run recall -- --count` gives 7,799 tokens (first box). `--estimate` gives **$1.12 to $3.64** for 360 calls (input $0.76; each order's cached prefix is 7,502 tokens). The 90 probes are in `scripts/recall-probes.json`, waiting on the owner's read. These pairs share ground in the knowledge base itself, so their probes are the most likely to be answered with the neighbour entry:

- Mass / Visual weight
- Contrast / Complementary relationship
- Balance of directional forces / Dynamic balance
- Grouped planes / Group movement
- Visual continuity / Flow
- Taper / Section / Static, dynamic and curvilinear planes
- Growing out of / Fusion
- Silhouette / Profile
- Soft and hard transition / Edge treatment
- Visual structure / Dependent, independent, precarious balance

A probe the knowledge base cannot settle lowers both conditions where the pair sits in the same five entries. Where the pair is far apart in the file (Visual continuity / Flow, Mass / Visual weight, Silhouette / Profile), it lowers only the in-prompt rate. Such misses are listed in the summary, so the owner can judge whether a miss is recall or the probe.

**2026-12-06 (agent), result: passes. Done.** The owner read the probes and approved the run. 360 calls, $1.054 actual (estimate $1.12 to $3.64). Every call named the right entry: 100% in the baseline and at the start, middle and end, with no misses, including the ten overlapping pairs above. ADR 0001 is now accepted, with the result added. The results are in `docs/recall-test/summary.md` and `results.json`, and in `docs/test-plan.md`. Limit, for the report: both conditions hit 100%, so the test shows no loss from position at 7,799 tokens, but it cannot measure a small one. Harder probes would be needed to test a larger knowledge base. A small fix after the run: baseline prompts are no longer sent for caching. The run wrote them to the cache for nothing, a cost of under a cent.

**2026-12-06 (agent), correction after review:** "Ran at 7,799 tokens" overstated the size. The test sent the 90 entries without the file's headings and section notes, which is 7,352 tokens, behind a short recall-only instruction rather than the engine's instructions. The engine sends the whole file, headings included. The ADR and test plan now say what ran. Open for the owner: is this close enough, or should the test re-run once with the headings kept? The re-run would cost about $1. Headings would sit out of place in a rotated order, which is why they were dropped.
