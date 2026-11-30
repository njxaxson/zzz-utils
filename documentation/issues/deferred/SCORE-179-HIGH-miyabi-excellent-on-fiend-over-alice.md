---
id: SCORE-179
title: Nangong/Miyabi/Yuzuha is Excellent on Fiend and edges Nangong/Alice/Yuzuha
priority: high
area: scoring
status: deferred
opened: 2026-11-30
deferred: 2026-11-30
deferred-reason: Owner, 2026-11-30 walk: Fiend approved otherwise; needs fixing, but deferred.
tags: [SHILL-03, SHILL-05, AOD-01]
related: [../resolved/SCORE-168-MEDIUM-full-aod-too-high-on-horizon.md]
---

## Symptom

Owner, 2026-11-30 walk: "Miyabi is an issue here, it needs to be fixed; at the very least Nan/Alice/Yuzu
should be better." Miasmic Fiend Unfathomable rates anomaly +2 and rupture +1, is weak to ether and physical,
and favors Alice and Aria. Miyabi is ice, so off-element.

| Team | Calibrated |
|----|----|
| Nangong/Miyabi/Yuzuha | **354.4 Excellent**, #15 |
| Nangong/Alice/Yuzuha | 354.2 Excellent, #16 |
| Miyabi/Remielle/Vivian | 351.3 Great |
| Miyabi/Vivian/Yuzuha | 345.8 Great |

Two things are wrong:

* **Nangong/Miyabi/Yuzuha should be Great.** This is the owner's 2026-11-26 watch: they have played the team
  here. After the SCORE-173 round it was 352.1 Great. SCORE-168's re-anchor then lifted every anomaly team by
  about 2.3, which put it back over the 353.0 line.
* **Nangong/Alice/Yuzuha should beat it.** Alice is favored on this boss and on-element; Miyabi is neither.
  Rankings TEST 28 pins only Nangong/Alice/Yuzuha ≥ Miyabi/Vivian/Yuzuha, and that passes.

## Reproduction

```bash
node top-teams.mjs boss fiend 16 3
node matchups.js -b fiend -t nangong/miyabi/yuzuha -o --debug
node matchups.js -b fiend -t nangong/alice/yuzuha -o --debug
```

## Diagnosis

-

## Resolution

-
