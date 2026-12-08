# Open questions

Questions to settle later. None blocks the work so far. When one is settled, record the answer where it belongs (the ticket, `GLOSSARY.md` or an ADR) and remove it from here.

## From ticket 10: Keeping Insights, with Pointers

1. **Should removing an Insight delete it for good?** (raised 2026-12-06)
   - **Today:** clicking an Insight offers "Remove this Insight", which deletes it with no trace. The ticket didn't cover removal; it was added because highlighting keeps at once, so a slip of the mouse would otherwise stay and reach fCrit.
   - **Alternative:** hide it but keep the record, if removed Insights matter for the research or the Timeline (ticket 12).

2. **Should kept phrases be able to overlap?** (raised 2026-12-06)
   - **Today:** they can't. With "line" kept, highlighting "continuous curvilinear line" in the same turn is refused until "line" is removed, which loses when "line" was kept. That strains "a newer wording sits beside an older one".
   - **Alternative:** allow it, which means drawing nested highlights.

## From the turn-text module (architecture review, candidate 2)

1. **Should a non-breaking space in a turn count as white space in an Insight's phrase?** (raised 2026-12-07)
   - **Today:** the database treats it as a letter. Highlighting `the[NBSP]long curve[NBSP]` stores the phrase with those characters kept, where an ordinary space would be trimmed and collapsed to "the long curve". Measured in the test database (PGlite); not checked on the live Supabase database.
   - **Who it touches:** only fCrit's turns, and only if the model writes that character. A user's message has it changed to an ordinary space before sending.
   - **Decided for now:** the turn-text module gives the database's answer, so the page and a reload agree.
   - **Alternative:** treat it as white space in both, which needs a new migration for `span_words`.

2. **Should empty braces in a turn stop a highlight?** (raised 2026-12-07)
   - **Today:** if fCrit writes `{}` in a turn, it shows as plain text, but a highlight that starts or ends between the two braces is refused with "That phrase starts or ends inside a mark." The database and the turn-text module both do this.
   - **Who it touches:** only fCrit's turns; a user's typed braces become parentheses.
   - **Alternative:** count only braces with something inside them as a mark, which needs a new migration for `keep_insight`.
