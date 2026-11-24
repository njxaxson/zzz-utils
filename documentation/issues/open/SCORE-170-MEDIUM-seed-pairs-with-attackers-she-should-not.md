---
id: SCORE-170
title: Seed is scored as a good partner for attack carries she should never be paired with
priority: medium
area: scoring
status: open
opened: 2026-11-23
tags: []
related: [SCORE-169-MEDIUM-sunbringer-overcredited-on-revenant.md]
---

## Symptom

Final pre-release walk, Infernal Revenant: Norma/Seed/Sigrid 340.8 (Great) and Norma/Seed/Severian
322.8 (Great). Owner: "a bananas choice ... totally whack and definitely a modeling shortfall". Some
attack agents should not be paired with Seed, and the engine has no way to express that. The same
shapes show up elsewhere (Defiler Seed/YSG 305.5, Nightmare Seed/Severian 248.5).

**To resolve after the 3.4 release** (owner).

## Reproduction

Revenant board, Seed + Sigrid and Seed + Severian profiles.

## Diagnosis

Not investigated. The missing piece is a vocabulary for "this attack carry does not want Seed beside
it"; there is currently no anti-pairing mechanic for dual-attacker shapes.

The likely solution is to add a unique key `scaling.dominant=true`. Any team with two dominant DPS is heavily penalized. Seed herself would be dominant and would therefore have a limited number of attackers to join with. The following attackers would be marked dominant: YSG, Sigrid, Severian, Seed, Hugo.  This would let Seed be paired with suboptimal-but-still-suitable attackers such as Nekomata, Pyrois, Evelyn, SAnby, Soldier 11, Ellen, Harumasa, Zhu Yuan, Corin, Billy, Anton. (Seed's optimal teammates would be Cissia and Orphie.)

## Resolution

-
