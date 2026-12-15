---
id: PULL-020
title: Nangong is offered as a stunner to rosters she cannot stun for
priority: high
area: pull
status: open
opened: 2026-12-14
tags: [PULL-07]
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md]
---

## Symptom

The player: "Recommending Nangong as 'you lack ether stunner coverage'??? Nangong is more of an
anomaly sub-DPS and needs Sunna to function."

Two things go wrong, and the second is the bigger one.

* **The reason.** With Aria owned, Nangong's card is "Ether Stunner — you have no limited Ether
  stunner". Aria / Nangong / Sunna is a real team, so the pick is defensible. The *reason* is
  not: she is valued there as an anomaly enabler, not as ether coverage.
* **The pick, on rosters with no anomaly carry.** Nangong joins only on `anomaly` (and faction).
  [PULL-07] says such a stunner is for no other carry. Yet she is offered as a "Premium Stunner"
  on a roster whose only carry is Zhu Yuan, and as "Stunner Coverage" on a Norma / Caesar / Lucy
  roster. The same branch lists Dialyn and Norma first on a Miyabi / Yanagi anomaly roster, and
  neither of them joins anomaly.

## Reproduction

```bash
node pull-debug.js -d -u "Nicole,Anby,Billy,Aria"
node pull-debug.js -d -u "Nicole,Anby,Billy,Zhu Yuan,Seth"
node pull-debug.js -d -u "Nicole,Anby,Billy,Miyabi,Yanagi,Soukaku"
node pull-debug.js -d -u "Nicole,Anby,Billy,Norma,Caesar,Lucy"
```

They print, in order: `stunner-element-ether → Nangong`;
`stunner … Norma, Dialyn, Roxy, Ju Fufu, Nangong`; `stunner … Dialyn, Norma, Nangong, Roxy,
Ju Fufu`; `Stunner Coverage … Dialyn, Roxy, Ju Fufu, Nangong, Trigger`.

## Diagnosis

`detectStunnerGap` has three branches. Only the first one, "you own a limited stunner who can't
join some team type", checks legality. The other two, "you own no limited stunner" and "you own
exactly one", take every unowned limited stunner and sort by tier. Every new account goes
through the "own none" branch, so this is the common case, not an edge case.

The Ether Stunner wording comes from `detectStunnerElementGap`. It treats every unit tagged
`stun` as stun coverage, including Nangong, whose `pseudoRole` turns her into an anomaly unit
beside an anomaly teammate.

**Question for the owner:** for the engine, what is Nangong? A stunner who only works for
anomaly, or an anomaly sub-DPS who happens to make daze? The player's "needs Sunna for attack
comps" also needs reading: is Nangong ever right for an attack team?

**Test:** recommendations TEST 59, `KNOWN_RED` until fixed, with one part per roster: Zhu Yuan, Miyabi / Yanagi, Norma / Caesar / Lucy. The Aria "Ether stunner" reason waits on the question above.

## Resolution

-
