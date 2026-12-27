---
id: SCORE-184
title: SAnby/Trigger/Orphie outranks Seed teams and modern carries
priority: high
area: scoring
status: open
opened: 2026-12-24
tags: [BUFF-01, BUFF-19]
---

## Symptom

Owner, boss walk: "There is no way that SAnby team is better than Ju Fufu/Seed/Cissia." **Blocks the release.**
It is a cohesive team, but it doesn't deal modern carries' damage. Calibrated:

| Boss | SAnby/Trigger/Orphie | Should sit under |
|----|----|----|
| UCC | 340.5 | Ju Fufu/Seed/Cissia 326.7 |
| Defiler | 375.8 | Dialyn/Seed/Orphie 374.5, Claret 357.0 |
| Nightmare | 285.9 | Dialyn/Seed/Orphie 285.7, Dialyn/Seed/Cissia 278.3 |
| Revenant | 350.7 | Evelyn 347.3, Norma/Seed/Orphie 342.9 |

On Kusarikku, SAnby (Ju Fufu/Orphie, 285.2) leads Severian (276.3) by more than the owner expected.

## Reproduction

```bash
node matchups.js -b ucc -t sanby/trigger/orphie -o --debug
```

## Diagnosis

Aftershock buffs stack across the team: SAnby and Orphie each buff the other and Trigger, for 76.5 of the
team's 133 synergy points on UCC. Each is scaled by the receiver's `damage.basic`, so Trigger's 2.5 (the
stunner default is 2) raised every aftershock buff into her by a quarter. The owner wants a cap.

Kusarikku is mostly element: SAnby and Orphie are both on-weakness there (x1.12, Severian's team x0.96).

## Resolution

-
