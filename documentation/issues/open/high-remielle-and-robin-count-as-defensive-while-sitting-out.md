---
id: SCORE-147
title: Remielle and Robin count as defensive assists while sitting out of the rotation
priority: high
area: scoring
status: open
opened: 2026-10-27
---

## Symptom

Grace/Velina/Remielle passes Typhon (3 defensive assists required), but it cannot hit three
in a row in game. Remielle's `rotations: "limited"` takes her out of the rotation, so any chain
of three assists between Grace and Velina includes Grace's evasive assist.

Robin (3.4) has the same shape. Her Off-Field Guard locks out her Defensive Assist for 60s, so
she is a defensive unit with `rotations: "limited"`, just like Remielle.

## Reproduction

-

## Diagnosis

`getEffectiveAssists` (`team-scorer.js:520`) lowers the boss's requirement by one for each
limited unit, but the reliable-assist count at L1 (`team-scorer.js:2864`) still includes that
limited unit. That shortcut is only correct when the limited unit is evasive (Astra). See
[defensive assists](../../concepts/defensive-assists.md).

## Resolution

-
