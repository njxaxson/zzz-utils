---
id: PULL-027
title: Stunner, support and pairing candidates are chosen by fit, and the scorer disagrees
priority: high
area: pull
status: open
opened: 2026-12-15
tags: [PULL-12, PULL-07]
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md]
---

## Symptom

Candidates offered for an owned carry are often not in any of that carry's near-best scored
teams, by the partner ratio of `lib/pull-oracle.js` (best team with x and c over best team with c,
over every boss). Only the Lighter rows are pinned; the rest await owner rulings.

* Lighter is offered as a stunner (general, depth, fire element, pairings) for most attack,
  rupture and fire carries, and is never within 0.9 of their best. Owner: Lighter has no solid
  place in the meta.
* Astra leads the support card for carries the scorer pairs with Sunna or Cecilia.
* Evelyn and Alice are pitched as synergy with owned stunners who are not in their best teams.
* Cecilia, in the best team of a lone Sigrid, Evelyn or Ye Shunguang, is missing: the
  no-owned-support branch keeps supports within 75% of the best *fit*, and fit ranks Astra far
  above her.

## Diagnosis

Every carry-tied choice in the pull engine rests on `mechanicsFitScore`, a pairwise heuristic.
The scorer decides teams from the whole kit. Fit rates Lighter above Dialyn for Sigrid; the
scorer's best Sigrid teams never hold Lighter. No local patch fixes this: each tuning of fit
moves other pairs.

**Question for the owner:** should the pull engine read a generated, scorer-grounded partner
table (like `calibration.json`: built by a script from the scorer, fingerprinted, regenerated
in the verification loop), and keep only candidates who are top partners of an owned carry? It
keeps "never calls `scoreTeamForBoss`" at runtime, but makes the scorer the judge of who
belongs beside whom.

**Test:** recommendations TEST 71, `KNOWN_RED`: Lighter is not offered as a stunner for a lone
Sigrid, Severian or Ye Shunguang (only Sigrid fails today).

## Resolution

-
