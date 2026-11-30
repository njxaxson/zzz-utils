---
id: SCORE-178
title: Seed + Cissia only Good on Typhon, under off-weakness Sigrid and YSG
priority: medium
area: scoring
status: deferred
opened: 2026-11-30
deferred: 2026-11-30
deferred-reason: Owner, 2026-11-30 walk: Typhon approved; Seed + Cissia should be higher, not release-blocking.
tags: [SCAL-09]
---

## Symptom

Owner, 2026-11-30 walk: "Seed/Cissia should be higher on Typhon". Typhon Slugger has no shill ratings and is
weak to electric and wind. Seed and Cissia are both T1 electric attackers, so both are on-weakness, yet their
best team is Good and sits under two off-weakness attackers:

| Carry | Best team | Calibrated |
|----|----|----|
| Sigrid | Roxy/Sigrid/Astra | 319.5 Great |
| Ye Shunguang | Dialyn/YSG/Sunna | 318.3 Great |
| **Seed + Cissia** | Dialyn/Seed/Cissia | **309.2 Good**, #34 |
| Cissia | Roxy/Cissia/Sunna | 290.0 OK |
| Seed + Orphie | Dialyn/Seed/Orphie | 276.6 OK |

The board was approved, so this is not release-blocking. It has been flagged on every walk since the first;
the history is in `matchups/top-teams-review.md`.

## Reproduction

```bash
node top-teams.mjs boss typhon 40 3
node matchups.js -b typhon -t dialyn/seed/cissia -o --debug
```

## Diagnosis

-

## Resolution

-
