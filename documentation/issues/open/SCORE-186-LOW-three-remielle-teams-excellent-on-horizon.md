---
id: SCORE-186
title: Three Remielle teams are wrongly Excellent on Horizon
priority: low
area: scoring
status: open
opened: 2026-12-24
---

## Symptom

Owner, boss walk: these are placed correctly relative to other teams, but none should rate Excellent.
Phoenix outside Velina + Remielle is hard to see as Excellent. Excellent starts at 353.0.

| Team on Horizon | Calibrated |
|----|----|
| Burnice/Promeia/Remielle | 387.1 |
| Phoenix/Remielle/Vivian | 368.6 |
| Phoenix/Promeia/Remielle | 360.8 |

## Reproduction

```bash
node top-teams.mjs boss horizon 14 3 --released
```

## Diagnosis

-

## Resolution

-
