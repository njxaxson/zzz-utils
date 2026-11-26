---
id: SCORE-169
title: Sunbringer is overcredited on Infernal Revenant
priority: medium
area: scoring
status: open
opened: 2026-11-23
tags: [BURST-02, ELEM-01]
related: [SCORE-171-MEDIUM-blasphemer-still-needs-its-shill-intensity-escape-hatch.md, SCORE-165-HIGH-phoenix-only-level-with-evelyn-on-pompey.md]
---

## Symptom

Final pre-release walk: on Infernal Revenant (weak wind and ice, resists physical, attack shill,
Sigrid/Severian favoured, assists 3, chain parry, control 1) Roxy/Sunbringer/Robin scores 356.8
(Excellent, #40 overall, sixth profile), over Seed/Sigrid, Pyrois, Yixuan and Claret. She is off-element
(fire) on an attack-shill boss. Owner: while the profile ranking placement is correct, the score itself is overcredited.

**To resolve after the 3.4 release** (owner: board "passable enough for release").

## Reproduction

Released calibration, Revenant board, best Sunbringer line.

## Diagnosis

Not investigated. Candidates: scar burst return [BURST-02] and `greedy` paying out on a boss that does
not suit her; Robin's support credit.

**Re-measured 2026-11-25, after the shill round: worse.** Roxy/Sunbringer/Robin is 373.1 Excellent (#34)
on Revenant, up from 356.8. Two causes:

* the armorer calibration target (405 on attack's anchor [CAL-05]);
* the softer off-element penalty ([ELEM-01] 0.08), since she is fire on a physical-resistant,
  wind/ice-weak boss.

**Probably the same root as SCORE-171** (owner, 2026-11-25): Sunbringer also leads Phoenix on Pompey
and ties her on the Blasphemer without its escape hatch. Investigate her raw credit once, for both.

## Resolution

-
