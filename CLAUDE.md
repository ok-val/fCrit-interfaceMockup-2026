## Project

- Domain language: `GLOSSARY.md`. Decisions: `docs/adr/`. Tests and scenarios: `docs/test-plan.md`. Spec and tickets: `.scratch/fcrit-product/`.
- Every paid model run: state the expected cost and get the owner's approval first.
- `.references/` is copyrighted source material: keep it out of git, and paraphrase it with a page citation.
- `test-images/` is private test data. Send the model only the photos; `info.json` and `answer-key.md` stay local.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles, recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
