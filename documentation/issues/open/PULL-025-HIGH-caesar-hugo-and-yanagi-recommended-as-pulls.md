---
id: PULL-025
title: Caesar, Hugo and Yanagi are recommended as pulls — low tiers, the loss pool and free units are not excluded
priority: high
area: pull
status: tentatively-resolved
opened: 2026-12-15
closed: 2026-12-15
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md, PULL-023-MEDIUM-ju-fufu-listed-level-with-lighter-and-qingyi.md]
---

## Symptom

Found while triaging PULL-016: the player implied Caesar was being recommended, or was the basis
of a suggestion. Both happen, and more widely than Caesar.

* **T2 and below are recommended.** Ellen, Hugo, Harumasa and Zhu Yuan (T2.5) appear on visible
  cards. Caesar (T2.5) and Qingyi (T2) get a **High** verdict on most rosters. Banner tiles read
  that verdict.
* **Suggestions are made on behalf of T2 units.** "Cissia has strong mechanical synergy with your
  Ellen" and the same "…your Harumasa".
* **T1.5 is offered loosely.** Orphie is an Attack Sub-DPS pick on a Severian / Remielle / Vivian
  roster.
* **Loss-pool and free units are recommended.** Caesar, Yanagi and Zhu Yuan (loss pool) and SAnby,
  Jane Doe and Hugo (free to new players) read High or Medium almost everywhere. Nothing in
  `units.json` marks either group; only archetype prose mentions the loss pool.

## Reproduction

```bash
node pull-debug.js -10 -u "Nicole,Anby,Billy,Severian,Norma,Caesar,Lucy"
node pull-debug.js -d -u "Nicole,Anby,Billy,Ellen,Soukaku,Lycaon"
```

The first shows Ellen, Hugo, Harumasa and Zhu Yuan on cards. The second prints
`mech-synergy-ellen … your Ellen`. Recommendations TEST 64 sweeps eleven rosters and lists every
violation.

## Diagnosis

Candidates are "every unowned limited S-rank". No rule removes a unit for its tier or for how it
is obtained, so a T2.5 unit is a candidate like any other and sorts last only by tier.

The synergy detector screens the *owned* side by tier only for carries (T1.5 and better), and
the screen lets T2.5 Ellen and Harumasa through. Owned supports and stunners are not screened at
all.

**Owner ruling.**

* **T2 or below is never recommended**, and nothing is suggested on behalf of an owned T2-or-below
  unit.
* **T1.5 only in narrow cases.** Orphie beside an owned Trigger + SAnby is the example; it is hard
  to see another. Every other T1.5 limited candidate is also loss-pool or free (SAnby, Jane Doe,
  Yanagi), so in practice this rule is about Orphie.
* **Loss-pool and free units are never recommended**, whatever their tier: Caesar, Yanagi,
  Zhu Yuan; SAnby, Jane Doe, Hugo. This needs a new `units.json` field, for example
  `acquisition: "loss-pool" | "free"`. Name and shape are for the fix.

**Existing tests that will conflict.** TEST 4 asserts Yanagi *is* recommended beside Miyabi. TEST
54 (b) and (d) use SAnby as the fixture for dependency notes. Both need new fixtures in the fix.
TEST 15's Orphie claim is on a Trigger + SAnby roster, the allowed case. The [GAP-06] note that
"Yanagi beside Miyabi gets the upgrade gap" also needs rewriting.

**Test:** recommendations TEST 64, `KNOWN_RED` until fixed. It collects every violation across the
sweep before failing. (a) None of the six loss-pool or free units has a verdict or appears in a
gap. (b) No unowned T2-or-below unit has a verdict. (c) No gap names an owned T2-or-below unit as
its partner. (d) No T1.5 unit has a verdict on rosters without Trigger + SAnby. (e) Orphie is still
recommended beside Trigger + SAnby (passes today, a guard).

## Resolution

Tentatively resolved: the owner has walked it. Stays open until the full-pass walkthrough of PULL-016.

`acquisition` is an array on the unit object: `loss-pool` (Caesar, Yanagi, Zhu Yuan), `starter` (SAnby, Jane Doe + shop, Hugo), `free` (Zhao, Robin, Harumasa), `shop` (Qingyi, Burnice). Loss-pool, starter and T2-or-below are never pulls; T1.5 and free units only in pairing gaps, or (free) as the best legal fit for an owned carry; owned T2-or-below units are never the basis [PULL-09]. TEST 64 adds (f) free units in no ordinary gap on the sweep and (g) Zhao for YSG, Robin for Claret. TESTs 4, 35, 54 and 55 use pullable clones.
