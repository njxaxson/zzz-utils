---
id: SCORE-166
title: Kafka's teams score too low on Typhon Slugger and Sanguine Sweeper
priority: high
area: scoring
status: open
opened: 2026-11-23
tags: [ELEM-02]
related: [SCORE-165-HIGH-phoenix-only-level-with-evelyn-on-pompey.md]
---

## Symptom

Final pre-release walk, preview calibration: on Typhon Slugger (weak electric and wind, resists fire,
no shill, assists 3) the best Kafka lines are Kafka/Remielle/Vivian 346.0 (#12) and Kafka/Vivian/Yuzuha
339.6 (#15), both Great. Owner: Kafka's teams should be Excellent here (≥ 353.3). Above them sit Claret
377.3, Severian 368.1, Aria/Remielle/Velina 361.7 and Promeia/Remielle/Velina 357.0.

**Sanguine Sweeper (added 2026-11-23):** Full AoD 400.4 leads Kafka/Vivian/Yuzuha 364.4 by 36 (first-walk flag: Kafka should beat AoD). Owner: Sweeper and UCC are Kafka's best bosses, so she should be stronger here. Note: UCC is `anti: ["anomaly"]`, so the engine disqualifies Kafka there outright; check whether that matches the owner's view when this is worked.

**To resolve after the 3.4.1 release, before Kafka ships in the second half** (owner). Kafka is
`available: false`, so released-roster boards are unaffected. Note that there is some boss remodeling 
that this depends on: there is an idea to refine the way bosses shill and anti-shill archetypes that 
is necessary to make Kafka have a viable matchup on UCC. 

## Reproduction

Preview calibration (`generate-calibration.mjs -p`), Typhon board, best Kafka/Remielle/Vivian and
Kafka/Vivian lines.

## Diagnosis

Not investigated. Candidates: her disorder stun floor, which the owner has called hard to model; the
[ELEM-02] wind-vortex exemption, which lifted the Velina lines over her here; and the anomaly
calibration ceiling (SCORE-165).

## Resolution

-
