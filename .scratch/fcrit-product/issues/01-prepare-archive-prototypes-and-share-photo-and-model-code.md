# 01: Prepare: archive the prototypes and share the photo and model code

**What to build:** Make the engine work easy. The throwaway highlight and threads prototypes leave the working tree for a `prototype/` branch, each with a short note of the question it answered and the verdict (Threads as collapsible bubbles, Insights as packed words, one plain Pointer). Photo normalising (any format in, JPEG out, long edge capped at 1024 px, format detected from content) and the model client are pulled out of the Anatomy pass script into shared code the engine can reuse. The model prices (currently in the Anatomy pass script) move into the shared model code, so every script reports real costs. The Anatomy pass behaves exactly as before. The repo gets its first guardrail: a `check` script that runs the build and the tests (Node's built-in test runner, no new dependency), run by a pre-commit hook.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The prototype files and their `proto:*` scripts are committed to a `prototype/` branch, not to the working branch, with their verdicts in the commit or a note.
- [ ] The working branch no longer contains the prototype files or scripts.
- [ ] Photo normalising and the model client are shared code, used by the Anatomy pass.
- [ ] Model prices live in the shared model code.
- [ ] `npm run check` runs the build and the tests, with at least one test (for example, photo normalising returns a JPEG within the long-edge cap).
- [ ] A pre-commit hook runs `npm run check`, and a failing check blocks the commit.
- [ ] Re-running the Anatomy pass with `--review` and `--estimate` gives the same output as before (no paid run needed).
