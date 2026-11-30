---
status: proposed
---

# Formal Vocabulary knowledge base goes in the prompt, not retrieval

The legacy n8n engine retrieved Formal Vocabulary from a Supabase pgvector store. The rebuilt engine instead places the whole knowledge base (`knowledge/formal-vocabulary.md`, kept under about 5k tokens), in the AI interlocutor's cached prompt. This drops the embedding service and vector database. It also gives the model the whole vocabulary to choose from, rather than a few nearest examples it tends to anchor on.

This stays **proposed** until a positional recall test passes. The test places each target concept at the start, middle and end of the knowledge base. At today's size, the in-prompt hit rate must be within 5 points of an ideal-retrieval baseline (the correct entry plus four neighbours) at every position. Re-run the test whenever the knowledge base grows. If it fails, move to retrieval.
