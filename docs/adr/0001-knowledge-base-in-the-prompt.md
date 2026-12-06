---
status: accepted
---

# Formal Vocabulary knowledge base goes in the prompt, not retrieval

The legacy n8n engine retrieved Formal Vocabulary from a Supabase pgvector store. The rebuilt engine instead places the whole knowledge base (`knowledge/formal-vocabulary.md`, 7,799 tokens on the real tokenizer at acceptance), in the AI interlocutor's cached prompt. This drops the embedding service and vector database. It also gives the model the whole vocabulary to choose from, rather than a few nearest examples it tends to anchor on.

This was **proposed** until a positional recall test passed. The test places each target concept at the start, middle and end of the knowledge base. At today's size, the in-prompt hit rate must be within 5 points of an ideal-retrieval baseline (the correct entry plus four neighbours) at every position. Re-run the test whenever the knowledge base grows. If it fails, move to retrieval.

**Accepted 2026-12-06.** The recall test (`npm run recall`, results in `docs/recall-test/`) ran on the knowledge base's 90 entries without its headings and section notes (7,352 of the file's 7,799 tokens), behind a short recall-only instruction rather than the engine's: 90 probes, one per entry, each run with the whole knowledge base in three rotated orders (start, middle, end) and against the baseline. Every one of the 360 calls named the right entry: 100% at each position and in the baseline, for $1.05. The probes were not hard enough to separate the conditions (both scored 100%), so this shows no loss from position at today's size. It cannot measure a small one.
