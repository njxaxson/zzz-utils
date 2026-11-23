---
id: SCORE-163
title: Shill and anti are flat raw terms; make them proportional per archetype (refactor)
priority: high
area: scoring
status: deferred
opened: 2026-11-22
deferred-reason: Right direction long-term, but its blast radius (every shill and anti boss) is too risky this close to the 3.4 release (owner, 2026-11-22).
tags: [ELEM-01, WEAK-04]
related: [SCORE-162-HIGH-billy-loses-a-sixth-of-his-score-off-element-on-priest.md]
---

## Symptom

Miasma Priest is built for rupture, yet it pays a matching rupture carry a flat **+8** for its shill
(`SHILL_MATCH_BONUS`). Starlight Billy and Banyue sit in Good and OK there (293.4 and 276.4
calibrated, 2026-11-22), while a boss's element match is worth about 12% of a team's score since
[ELEM-01]. A boss's archetype preference is a matchup decision as large as its element, priced as a
rounding error.

## Reproduction

`node spec-boss.mjs` on Miasma Priest, or trace `Norma/Starlight Billy/Lucia` on it: the L3 line
`Shill match (rupture): +8` is the whole shill credit.

## Diagnosis

The same disease the element rework cured. Shill (`SHILL_MATCH_BONUS` 8, `TITLED_OFF_SHILL_BONUS`
[ARCH-05]) and anti (disqualification, and the [WEAK-04] anti-shill blanket) are flat raw terms, so
they are tiny beside everything else and land differently per archetype after calibration.

**The refactor:** a proportional per-archetype factor on the team score, like [ELEM-01], on a scale
such as -2 to +2 per archetype per boss (the owner's own `todo.txt` note: "revisit shill/anti by
using per-archetype -2 to +2 scale"). Shill bosses would lift their archetype by a set share; anti
bosses would push down without needing ad-hoc blankets. It moves every shill and anti boss, so it
needs its own write-up, fitting and boss walk, like SCORE-162.

**MUST be revisited with this refactor:** the rupture no-fuss credit and its rupture-shill boost
(2026-11-22) are a **stopgap** for exactly this problem on Priest and Wandering Hunter. With a
proportional shill factor the boost should go, and the no-fuss credit itself may not be needed at
all. Re-derive both, or remove them, as part of this work. The [WEAK-04] anti-shill blanket on
Infernal Revenant is in the same family.

## Resolution

-
