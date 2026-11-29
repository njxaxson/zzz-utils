---
id: SCORE-177
title: Starlight Billy edges Severian on Thrall & Sobek, against the approved ladder (Sigrid, then Severian)
priority: low
area: scoring
status: deferred
opened: 2026-11-29
deferred: 2026-11-29
deferred-reason: Owner, 2026-11-29: a problem, but all three are in the same band, so not a priority. Written up only.
tags: [COMP-05, CAL-05]
related: [../resolved/SCORE-173-HIGH-on-element-t0-carries-not-excellent-on-neutral-bosses.md]
---

## Symptom

The approved Thrall ladder has Sigrid #1 and Severian #2. Since the rupture no-fuss credit went from 18 to 50
and rupture's target from 385 to 394 (SCORE-173), Starlight Billy sits between them:

| Carry | Best team | Calibrated |
|----|----|----|
| Sigrid | Roxy/Sigrid/Astra | 395 Excellent |
| Starlight Billy | Norma/Starlight Billy/Lucia | 394 Excellent |
| Severian | Dialyn/Severian/Sunna | 392 Excellent |
| Yidhari | Norma/Yidhari/Lucia | 385 Excellent |

The [COMP-05] note from 2026-11-22 already allowed it ("Billy may pass Severian there"), but the owner
calls it a problem.

## Reproduction

```bash
node top-teams.mjs boss thrall 16 3
```

## Diagnosis

Not investigated. Billy earns the full no-fuss credit (his `chains: 1` need counts as no fuss), and Thrall
rates rupture +1. Severian is scored as T0 [PIPE-09] and Thrall rates attack +1 too. The gap is 2 points,
inside one band, so a fix needs a reason specific to Billy or Severian on this boss, not a global tune.
No mechanics or rankings test pins Severian over Billy here.

## Resolution

-
