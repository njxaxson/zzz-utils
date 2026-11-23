---
id: SCORE-168
title: Full AoD (Aria/Nangong/Sunna) still ranks too high on Scorched Horizon
priority: medium
area: scoring
status: open
opened: 2026-11-23
tags: [AOD-01, ELEM-02]
related: [SCORE-166-HIGH-kafka-teams-under-excellent-on-typhon.md]
---

## Symptom

Owner flag in all three top-teams walks: Full AoD ranks too high on Scorched Horizon (weak wind and
ice, resists electric, anomaly shill, Velina favoured, anomaly state wind, weak to abloom). Final
pre-release walk: Full AoD 377.2 (#3), level with Sigrid 376.5 and over Phoenix/Remielle/Velina 370.3,
Promeia solo 368.6 and Aria/Remielle/Velina 366.5. Only the Promeia/Remielle lines (413.4, 402.4) beat it.

Trimming CONJUNCTIVE_SYNERGY_BONUS 45 -> 40 [AOD-01] moved it only 381.9 -> 377.2: its height here
comes from the boss (wind anomaly state, abloom), not the AoD synergy.

**To resolve after the 3.4 release** (owner: no upheavals this close to release).

## Reproduction

Preview calibration, Horizon board, Full AoD vs the anomaly lines listed above.

## Diagnosis

Not investigated beyond the synergy-trim probe (2026-11-22, `matchups/top-teams-review.md`).

## Resolution

-
