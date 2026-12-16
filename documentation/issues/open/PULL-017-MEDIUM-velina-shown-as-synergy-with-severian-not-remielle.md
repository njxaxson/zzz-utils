---
id: PULL-017
title: Velina is shown as synergy with Severian instead of with the owned Remielle
priority: medium
area: pull
status: tentatively-resolved
opened: 2026-12-14
closed: 2026-12-15
tags: [PULL-04, PULL-07]
related: [PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md]
---

## Symptom

A roster owns Severian, Remielle, Phoenix and Yuzuha. Velina's card says "Velina has mechanical
synergy with your Severian". She is also listed in "Synergy with Severian", beside Sunna, Astra
and Trigger.

To a player this is backwards. Velina is a wind anomaly sub-DPS, and nobody puts her in a
Severian attack team. Her real pull reason on this roster is Remielle (and Phoenix), which the
card never mentions.

## Reproduction

```bash
node pull-debug.js -o -u "Nicole,Anby,Billy,Severian,Remielle,Phoenix,Yuzuha"
```

Prints `mech-synergy-severian … Sunna, Velina, Astra and Trigger` and, on Velina's card,
`• Velina has mechanical synergy with your Severian`.

Pair fit (`mechanicsFitScore`, supplier → consumer):

| Pair | Fit |
|----|----|
| Velina → Severian | 29.0 |
| Velina → Phoenix | 8.8 |
| Velina → Remielle | 4.8 |

## Diagnosis

Severian's +30% DMG passive switches on when a second wind agent is on the team. [PULL-04]
credits that passive to whichever teammate switches it on. Velina is wind, so she earns it in
full, with nothing to check whether she would ever play in an attack team.

The legality gate does not stop it either. Velina's `join` includes `wind`, so she "joins"
Severian directly [PULL-07]. Both rules are behaving as written; together they give the wrong
answer.

Velina's value to Remielle is a team value (wind anomaly gauge for Remielle's anomaly-teammate
buffs), not a buff Velina hands to Remielle. A pairwise fit score cannot see it, so the
Remielle reason never appears.

**Not yet known:** whether Velina → Severian is legal in the scorer's team generation, and what
Severian / Velina / a stunner actually scores. That decides whether this is a wording fix or a
fit fix.

**Question for the owner:** is "an anomaly sub-DPS never counts as an attack carry's synergy
partner" a fair rule? Or should Severian's passive only be credited by units whose archetypes
include attack?

**Test:** recommendations TEST 56, `KNOWN_RED` until fixed. It asserts no gap listing Velina names Severian on this roster. When the Remielle path exists, add a part that her reasons name Remielle.

## Resolution

Tentatively resolved: the owner has walked it. Stays open until the full-pass walkthrough of PULL-016.

A sub-DPS candidate makes a mechanical-synergy claim only for an owned carry of an archetype it backs ([GAP-05] in `detectMechanicalSynergies`). Velina backs anomaly, so Severian's wind passive no longer pitches her. TEST 56 passes. The Remielle reason is still not shown: it is a team value no pairwise fit sees. Owner ruling: the rule is right. Teams rarely cross archetypes; monoshock does, and is not good enough to drive recommendations.
