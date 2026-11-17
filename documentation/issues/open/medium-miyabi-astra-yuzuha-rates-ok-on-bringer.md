---
id: SCORE-160
title: Miyabi/Astra/Yuzuha rates OK on Sacrifice Bringer, against the "at least Good" ruling
priority: medium
area: scoring
status: open
opened: 2026-11-16
tags: [WEAK-01, PIPE-06]
---

## Symptom

Owner ruling (2026-10-08): Miyabi/Astra/Yuzuha rates at least **Good** on Sacrifice Bringer, the
frost-weak boss built for her. It rates **OK**.

That was already true **before** the 3.4 tier moves: 281.5 calibrated, where Good starts at
291.3. Rankings TEST 96 did not notice, because it asserted a raw floor (448) that stopped
tracking the rating when calibration moved. The 3.4 tiers (Miyabi and Yuzuha to T0.5) take the
team to 445.4 raw and 279.5 calibrated, which finally tripped the raw floor.

TEST 96 now asserts the rating itself and is red until this is resolved.

## Reproduction

```bash
node test-rankings.mjs -96
```

It prints: `must rate Good or better, got OK at 279.5 calibrated`.

## Diagnosis

-

## Resolution

-
