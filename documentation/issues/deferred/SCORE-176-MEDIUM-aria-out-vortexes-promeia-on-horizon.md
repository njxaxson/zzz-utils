---
id: SCORE-176
title: Aria earns +107 from vortex alone on Scorched Horizon, double Promeia's, on the boss built for Promeia
priority: medium
area: scoring
status: deferred
opened: 2026-11-29
deferred: 2026-11-29
deferred-reason: Owner, during SCORE-168, "a problem for another time". Written up only; not investigated or fixed.
tags: [VTX-03, VTX-05, AOD-01]
related: [../resolved/SCORE-168-MEDIUM-full-aod-too-high-on-horizon.md]
---

## Symptom

Owner, 2026-11-29: "Aria gets +107 on Horizon from vortex alone?!" Scorched Horizon is the wind-state boss,
designed to favour Promeia (pure ice, the strongest vortex element). The engine pays Aria (ether) about twice
Promeia's vortex there:

| Team on Horizon | Agent | Vortex bonus | Element tier, compressed | Proficiency factor | Proc rate |
|----|----|----|----|----|----|
| Nangong/Aria/Sunna | Aria | **+107.1** | ether 2.00 → 2.00 | ×2.25 | ×1.37 |
| Nangong/Aria/Sunna | Nangong | +46.4 | ether 2.00 → 2.00 | ×1.33 | ×1.00 |
| Aria/Remielle/Velina | Aria | +73.9 | ether 2.00 → 2.00 | ×2.25 | ×1.37 |
| Promeia/Remielle/Vivian | Promeia | +50.2 | ice 4.00 → 2.83 | ×1.33 | ×1.11 |
| Promeia/Remielle/Vivian | Vivian | +37.3 | ether 2.00 → 2.00 | ×1.28 | ×1.22 |

Aria's +107 beside Nangong and Sunna, against +74 beside Remielle and Velina, comes from the proc-damage buff
scale on her procs. Nangong is a stunner whose anomaly role is a pseudo-role, yet she is paid a full anomaly
agent's vortex.

## Reproduction

```bash
node matchups.js -b horizon -t nangong/aria/sunna -o --debug
node matchups.js -b horizon -t promeia/remielle/vivian -o --debug
```

Look for the "Vortex bonus" lines in Layer 4.

## Diagnosis

Not investigated. Candidates, to measure before changing anything:

* **Proficiency outweighs the element.** Aria's `ap` 4.5 gives ×2.25; Promeia's 2 gives ×1.33. The tier
  compression (a square root anchored at 2) takes ice's 4.0 down to 2.83, so ether's 2.0 at Aria's Proficiency
  beats ice at Promeia's. The pending [VTX-04] re-check (scorer-math feature, step 2) is about these same
  vortex values.
* **The proc-damage buff** lifts Aria's vortex from 74 to 107 beside Nangong and Sunna.
* **Nangong's pseudo-anomaly role** collects a full vortex payout.

SCORE-168 trimmed Full AoD through its declared synergy instead [AOD-01], which put Promeia/Remielle/Vivian back
ahead on Horizon (436 vs 431). This issue is the vortex modelling underneath.

## Resolution

-
