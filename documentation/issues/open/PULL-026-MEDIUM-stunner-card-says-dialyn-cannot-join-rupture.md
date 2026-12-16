---
id: PULL-026
title: The stunner card says Dialyn can't join rupture teams when only a third agent is missing
priority: medium
area: pull
status: open
opened: 2026-12-15
tags: [PULL-07, PULL-09]
---

## Symptom

On a Yixuan + Dialyn roster the stunner card read "Your limited stunner Dialyn can't join your
rupture teams". Dialyn joins Yixuan. Found during the PULL-016 triage.

## Reproduction

```bash
node pull-debug.js -o -16 -u "Nicole,Anby,Billy,Yixuan,Dialyn"
node pull-debug.js -o -16 -u "Nicole,Anby,Billy,Yixuan,Nangong"
node pull-debug.js -o -16 -u "Nicole,Anby,Billy,Miyabi,Dialyn"
```

**Before the fix** (commit 8d54c32: `git archive 8d54c32 | tar -x -C <dir>`, then run from `<dir>`): the first says "Your limited stunner Dialyn can't
join your rupture teams". **Today** it says nothing of the kind. The other two are true claims and
must keep saying "can't join" (Nangong for rupture, Dialyn for anomaly), before and after.

## Diagnosis

Owned stunners' coverage used `canFieldWith`, which needs an owned third that makes the trio
legal. Nicole avoids rupture and Billy is an attack carry, so no owned third fit, and the card
blamed Dialyn. It is one case of a wider fault: the stunner, support and free-unit checks each
used a different legality test (`canShareTeam`, `couldShareTeam`, `couldStunFor`), and only the
element-stunner gap used the join-toward rule from PULL-015.

## Resolution

Fix in place; open until the owner verifies it.

One predicate, `legality.serves(x, carry)`, replaces all of them [PULL-07]: x joins the carry
through the owned roster, or directly (or as flex 2+) with a third still to pull, and the stunner
archetype rules hold. `canFieldWith` is built on it. Recommendations TEST 65 sweeps ten rosters:
(a) every candidate on a stunner or support card serves an owned carry; (b) no "can't join your
X teams" names a stunner who serves an owned X carry.
