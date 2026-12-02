---
id: SCORE-182
title: Burnice/Remielle/Velina drops to Good on Pompey under the preview calibration
priority: low
area: scoring
status: deferred
opened: 2026-12-02
deferred: 2026-12-02
deferred-reason: Owner, 2026-12-02 (SCORE-178 cutoff sweep): the team deserves Great, but the cutoff can't move to fix it. Written up only.
tags: [CAL-05]
related: [../resolved/SCORE-178-MEDIUM-seed-cissia-too-low-on-typhon.md]
---

## Symptom

The owner says Burnice/Remielle/Velina should be a Great matchup on Notorious Pompey. Today (3.4 first half, live
calibration) it is: 318.94, #39 on the board. Under the preview calibration (the next phase, with the upcoming
units in the anchor pool) it falls to 317.91, just under the Great cutoff (318.2), and rates Good.

| Calibration | Anomaly anchor | Burnice/Remielle/Velina | Rating |
|----|----|----|----|
| Live (`calibration.json`) | 680.2 | 318.94 | Great |
| Preview (`calibration.preview.json`) | 678.1 | 317.91 | Good |

Raw score 514.9 in both. Only the anomaly anchor moves.

## Why the cutoff can't fix it

The SCORE-178 sweep tried lowering Great to 317.9. That lets this team in, but it also lets in
Trigger/Orphie/SAnby on Sanguine Sweeper (317.96, attack archetype, same in both calibrations), which the owner
rejected as not Great. The unwanted team sits 0.05 above this one, so no cutoff separates them. A fix has
to come from the team's own credit or from the preview anomaly anchor, not from the bands.

## Reproduction

Score the team on `pompey` and calibrate with each file (`lib/calibration.js` `calibrate(raw, 'anomaly', cal)`).

## Diagnosis

Not investigated. The preview pool has 13 distinct anomaly carries vs 14 live, and fewer rows (22,363 vs 25,391).
Start by finding which pool change moves the anchor by 2.1 points.

## Resolution

-
