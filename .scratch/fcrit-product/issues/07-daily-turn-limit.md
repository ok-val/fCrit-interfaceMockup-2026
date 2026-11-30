# 07: Daily turn limit

**What to build:** Each tester gets 40 fCrit turns a day. Before calling the model, the turn endpoint counts that user's fCrit turns since midnight; at the limit, fCrit says "Let's pick this up tomorrow" instead of failing silently, and no model call is made. The number is a single setting, a placeholder until the real cost per turn is measured.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] The 41st turn of the day gets the message and makes no model call (tested with a stand-in model).
- [ ] The count resets at midnight (tested).
- [ ] The limit is one setting.
