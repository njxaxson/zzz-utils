---
id: SCORE-186
title: Three Remielle teams are wrongly Excellent on Horizon
priority: low
area: scoring
status: deferred
opened: 2026-12-24
deferred-reason: Owner, 2026-12-27 — proposal recorded, not approved; doesn't block a release
tags: [BUFF-10]
---

## Symptom

Owner, boss walk: these are placed correctly relative to other teams, but none should rate Excellent.
Phoenix outside Velina + Remielle is hard to see as Excellent. Excellent starts at 353.0.

| Team on Horizon | Calibrated |
|----|----|
| Burnice/Promeia/Remielle | 387.5 |
| Phoenix/Remielle/Vivian | 365.9 |
| Phoenix/Promeia/Remielle | 359.8 |

## Reproduction

```bash
node top-teams.mjs boss horizon 14 3 --released
```

## Diagnosis

Horizon's own wind turns every proc into a vortex, so these teams get Velina's reactions without her. The
abloom weakness adds 20-30 raw.

* **The Phoenix pair:** her crit makes a teammate's vortex pay x1.6 (`PROC_BUFF_VORTEX_SCALE` 0.15 x weight 4).
  Her crit is typically 55% rate at 40% damage ([buff weights](../../data-model/buff-weights.md)), about x1.22.
* **Burnice/Promeia/Remielle** has no such term. Halving every vortex on Horizon still leaves it at 358.7,
  and drops Aria/Velina/Sunna and Nangong/Promeia/Sunna to Great.

## Proposal: not yet approved by the owner

Pay Phoenix's crit on teammates' vortexes at x1.22 in `teamProcDamageBuff`. Leave Jane and Sunna as they are.

| Team on Horizon | At x1.22 |
|----|----|
| Phoenix/Promeia/Remielle | 347.0 Great |
| Phoenix/Remielle/Vivian | 355.3 Excellent |
| Burnice/Promeia/Remielle | 387.5 Excellent, unchanged |

* **Why:** it corrects a wrong price from the kit's own numbers, and is not fitted to the boss.
* **Why not Jane:** hers is overpaid too (x1.45 against x1.20), but repricing her fails mechanics MD12, and
  her rungs are settled and thin.
* **Accept the other two:** no targeted lever reaches Burnice's team, and its placement is right.
* **Untested alone:** the trial repriced Jane as well, and only MD12 failed. Run all suites on Phoenix alone.

## Resolution

-
