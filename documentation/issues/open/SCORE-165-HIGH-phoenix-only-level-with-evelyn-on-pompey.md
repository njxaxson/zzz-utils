---
id: SCORE-165
title: Calibration sets every archetype's ceiling equal, so the anomaly meta cannot outrank attack
priority: high
area: scoring
status: open
opened: 2026-11-22
tags: [CAL-04]
related: [SCORE-163-HIGH-priest-pays-rupture-a-flat-8-for-its-shill.md]
---

## Symptom

On Notorious Pompey, a fire-weak boss where the owner expects Phoenix/Remielle/Velina to be a clear
frontrunner (it has the highest damage ceiling in the game in real play, by a very large margin), it
scores 393.2 calibrated: 0.9 above Norma/Evelyn/Astra (392.3). On The Blasphemer, Sunbringer beat the
favoured Phoenix by 37.6 until `shillIntensity` was used as an escape hatch (2026-11-22).

**To resolve after the 3.4 release** (owner).

## Reproduction

Best Phoenix/Remielle/Velina and best Evelyn line on Pompey, raw and calibrated (rankings TEST 116 pins
the ladder; the Pompey rung passes by 0.9).

## Diagnosis

Calibration multiplies each archetype by one factor chosen so that archetype's own top-10 mean lands on
the 400 target. Phoenix's Pompey line is about 648 raw, 98% of anomaly's top-10 mean (658.6); Evelyn's is
about 508 raw, 98% of attack's (518). Both land near 392. By construction the engine cannot say "the best
anomaly teams out-damage the best attack teams": every archetype's ceiling is set equal.

**The fix is a calibration design change:** per-archetype targets (e.g. anomaly's top landing near 420),
or another way to express that archetype ceilings differ. It moves every score of the affected
archetypes, so it needs its own write-up, fitting and boss walk. Pooled armorer [CAL-04] borrows attack's
factor and already overshoots its target (~7% after Sunbringer's scar and greedy), so the same question
applies there in reverse.

**Escape hatches to revisit with it:** `shillIntensity: 5` on The Blasphemer (2026-11-22), which exists
only to put Phoenix over Sunbringer there.

**Final walk, 2026-11-23:** Pompey shows Sunbringer 424.4 over Phoenix/Remielle/Velina 393.2 (about 4 bands). Owner: Phoenix should lead, but the ranking is acceptable for release. Bucketing would rather spend Sunbringer here and keep Phoenix for an anomaly-centric boss. Re-check Pompey when this is fixed.

## Resolution

-
