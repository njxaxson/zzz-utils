---
id: SCORE-185
title: Phoenix/Remielle/Vivian outranks Phoenix/Velina/Yuzuha
priority: high
area: scoring
status: open
opened: 2026-12-24
tags: [BUFF-10, COH-05]
---

## Symptom

Owner rule: Phoenix/Velina/Yuzuha leads Phoenix/Remielle/Vivian, unless the boss is weak to ether or abloom.
Phoenix's anomaly crit lands on vortexes but not on disorders. **Blocks the release.** Calibrated:

| Boss | Phoenix/Remielle/Vivian | Phoenix/Velina/Yuzuha |
|----|----|----|
| Blasphemer | 386.5 | 366.3 |
| Pompey | 339.0 | 321.2 |
| Bringer | 317.4 | 306.2 |
| Aberrant (luminize-weak, favors Remielle) | 374.8 | 328.9 |

## Reproduction

```bash
node matchups.js -b blasphemer -t phoenix/remielle/vivian,phoenix/velina/yuzuha -o --debug
```

## Diagnosis

Phoenix has `scaling.buffs: 3`, so every teammate must use her crit buff, supports included [COH-05]. Yuzuha
can't, and the team pays the wasted-buff penalty (10.5) and a x0.962 teamwork multiplier. Vivian counts as
using it fully, although her disorders clear the procs a crit would land on.

## Resolution

-
