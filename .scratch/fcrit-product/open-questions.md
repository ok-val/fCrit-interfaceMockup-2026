# Open questions

Questions to settle later. None blocks the work so far. When one is settled, record the answer where it belongs (the ticket, `GLOSSARY.md` or an ADR) and remove it from here.

## From ticket 10: Keeping Insights, with Pointers

1. **Should removing an Insight delete it for good?** (raised 2026-12-06)
   - **Today:** clicking an Insight offers "Remove this Insight", which deletes it with no trace. The ticket didn't cover removal; it was added because highlighting keeps at once, so a slip of the mouse would otherwise stay and reach fCrit.
   - **Alternative:** hide it but keep the record, if removed Insights matter for the research or the Timeline (ticket 12).

2. **Should kept phrases be able to overlap?** (raised 2026-12-06)
   - **Today:** they can't. With "line" kept, highlighting "continuous curvilinear line" in the same turn is refused until "line" is removed, which loses when "line" was kept. That strains "a newer wording sits beside an older one".
   - **Alternative:** allow it, which means drawing nested highlights.
