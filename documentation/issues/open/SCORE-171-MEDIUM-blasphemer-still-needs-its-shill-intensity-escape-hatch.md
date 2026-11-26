---
id: SCORE-171
title: The Blasphemer still needs its shillIntensity escape hatch for Phoenix to beat Sunbringer
priority: medium
area: scoring
status: open
opened: 2026-11-25
tags: [CAL-05, SHILL-02]
related: [SCORE-165-HIGH-phoenix-only-level-with-evelyn-on-pompey.md, SCORE-169-MEDIUM-sunbringer-overcredited-on-revenant.md]
---

## Symptom

The Blasphemer carries `shillIntensity: 5`, the release-deadline escape hatch, so that the favoured
Phoenix beats Sunbringer there. The hatch was tracked inside SCORE-165. That issue is resolved by
per-archetype calibration targets [CAL-05], but the targets did not make the hatch removable.

Without the hatch, at anomaly target 415 (calibrated):

| Team | Score |
|----|----|
| Norma/Sunbringer/Robin | 431.5 |
| Phoenix/Remielle/Velina | 430.5 |

## Reproduction

Score the Blasphemer with `mechanics.shillIntensity` set to 1 and compare the best Phoenix and best
Sunbringer lines, calibrated.

## Diagnosis

| Anomaly target | Phoenix, no hatch | Effect elsewhere |
|----|----|----|
| 415 (now) | 430.5 | Phoenix and Sunbringer tie |
| 417 | 432.5 | Phoenix passes Sunbringer, but Nangong/Miyabi/Yuzuha on Revenant sits 0.1 under Excellent |
| 420 | — | NMY reaches Excellent on Revenant, against the owner's ruling |

So calibration has no room left to retire the hatch. The likelier cause is the other side:

* **SCORE-169:** Sunbringer is over-credited off her best matchups.
* **Pompey:** she also leads Phoenix there by 21.

A fix to her raw credit would likely free the hatch as a side effect.

**Linked to SCORE-169** (owner, 2026-11-25): probably one Sunbringer raw-credit problem. Fix there first;
then re-test the Blasphemer without `shillIntensity`.

## Resolution

-
