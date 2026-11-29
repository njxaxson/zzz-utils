---
id: SCORE-175
title: A resisted support or defense agent pays up to −24 for damage it barely deals (Robin on Nightmare)
priority: medium
area: scoring
status: deferred
deferred: 2026-11-29
opened: 2026-11-26
tags: []
related: [../resolved/SCORE-167-HIGH-claret-only-ok-on-nightmare.md]
---

## Symptom

On Primordial Nightmare (resists ether), Robin, an ether defense agent, costs Roxy/Claret/Robin
**−24** in L3: "damage-relevant resistance: -24 (damage 3)". Owner (2026-11-26): "way too big a penalty
for a defense agent". For comparison, Claret's whole control-intercept answer on the same boss is +17.

## Reproduction

`node` trace of Roxy/Claret/Robin on `nightmare` with `debug: true`; look under LAYER 3.

## Diagnosis

Not investigated. The L3 block "Damage-relevant resistance for support/defense units" charges
`8 × max(damage weight)` to any support or defense agent whose element the boss resists, when its
largest damage weight is above 1. Robin's `damage.aftershock: 3` makes that the maximum 24. The penalty
reads the damage annotation's magnitude, not how much of the team's damage the agent actually deals.

## Resolution

-
