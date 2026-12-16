---
id: PULL-027
title: Stunner, support and pairing candidates are chosen by fit, and the scorer disagrees
priority: high
area: pull
status: tentatively-resolved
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
* Astra leads the support card for a lone Sigrid or Evelyn, ahead of Cecilia and Sunna.

## Reproduction

Reproduces today; commit 8d54c32 did not show it (fit-chosen candidates came with later fixes).

```bash
node pull-debug.js -o -16 -u "Nicole,Anby,Billy,Sigrid"
node pull-debug.js -o -16 -u "Nicole,Anby,Billy,Evelyn"
```

Sigrid: Premium Stunner reads `[Norma, Dialyn, Roxy] > Ju Fufu > Lighter` (Lighter should not be
there), and Premium Support reads `Astra > [Cecilia, Sunna]`. Evelyn: the same support ladder.
Guards that pass today: a lone Severian or Ye Shunguang shows no Lighter.

**Sweep of lone limited carries** (scorer partner ratio, 1.00 = in the carry's best team):

| Carry | Card | Offered below 0.9 |
|----|----|----|
| Sigrid | Premium Stunner | Lighter 0.84 |
| Evelyn | Premium Stunner | Lighter 0.85 |
| Ye Shunguang | Premium Stunner | Trigger 0.89 |
| Alice · Promeia | Anomaly Support | Astra 0.85 · 0.88 |
| Aria | Anomaly Support | Cecilia 0.76, Astra 0.86 |
| Seed | Attack Support | Cecilia 0.84, Sunna 0.88, Astra 0.83, Yuzuha 0.66 |

For Sigrid and Evelyn the scorer ties Astra with Cecilia (1.00), so Astra leading their support
card is not contradicted by it.


Every carry-tied choice in the pull engine rests on `mechanicsFitScore`, a pairwise heuristic.
The scorer decides teams from the whole kit. Fit rates Lighter above Dialyn for Sigrid; the
scorer's best Sigrid teams never hold Lighter. No local patch fixes this: each tuning of fit
moves other pairs.

**Owner ruling:** no scorer table and no cutoff. Supports need none: `intended` and the
support model already decide who supports which archetype. A weaker stunner may be offered
(Lighter for Sigrid or Evelyn, Trigger for Ye Shunguang) as long as the ladder puts it alone on
the bottom rung.

**Test:** recommendations TEST 71 pins that ruling: Lighter last for Sigrid and Evelyn, Trigger
last for Ye Shunguang, no Lighter for Severian.

## Resolution

Tentatively resolved: the owner has walked it. Stays open until the full-pass walkthrough of PULL-016. The bottom-rung ruling needed no engine change; today's
ladders already meet it. Two related engine changes came out of the walk. A roster with no carry worth building on (a lone Burnice, Remielle,
Velina or Vivian) keeps its stunner card, below every DPS card [GAP-11]: the account still
lacks a stunner, but the DPS comes first (owner ruling). A stunless carry is recommended only
the stunners its synergy names [PULL-15].
