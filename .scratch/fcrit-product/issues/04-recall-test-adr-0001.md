# 04: Recall test (ADR 0001)

**What to build:** The positional recall test that decides whether the whole knowledge base can stay in the prompt. Each target concept is placed at the start, middle and end of the knowledge base; at today's size the in-prompt hit rate must be within 5 points of an ideal-retrieval baseline (the correct entry plus four neighbours) at every position. The knowledge base's token count is checked with the real tokenizer at the same time.

**Blocked by:** 01. It also waits on the owner's larger API credit becoming available.

**Status:** ready-for-agent

- [ ] The knowledge base's real token count is recorded.
- [ ] The test design and its expected cost are stated and approved before any paid run.
- [ ] Hit rates per position, in-prompt and baseline, are recorded.
- [ ] ADR 0001 is set to accepted if it passes; if it fails, the result and the move to retrieval are recorded in a new ADR.

## Comments

**2026-12-01 (agent, from 03):** The knowledge base measured 7,799 tokens on the real tokenizer during 03 (`docs/test-plan.md`), against the "about 5k" in ADR 0001. Open for the owner: run the recall test at this size, or trim `knowledge/formal-vocabulary.md` first? The first box stays open until the count is taken again as part of this test.
