---
id: SCORE-168
title: Full AoD (Aria/Nangong/Sunna) ranks over the ideal Remielle teams on Scorched Horizon and Discordant Solo
priority: medium
area: scoring
status: open
opened: 2026-11-23
tags: [AOD-01, ELEM-02, SHILL-03]
related: [../resolved/SCORE-166-HIGH-kafka-teams-under-excellent-on-typhon.md]
---

## Symptom

Owner flag in all three top-teams walks: Full AoD ranks too high on Scorched Horizon (weak wind and
ice, resists electric, anomaly shill, Velina favoured, anomaly state wind, weak to abloom). Final
pre-release walk: Full AoD 377.2 (#3), level with Sigrid 376.5 and over Phoenix/Remielle/Velina 370.3,
Promeia solo 368.6 and Aria/Remielle/Velina 366.5. Only the Promeia/Remielle lines (413.4, 402.4) beat it.

Trimming CONJUNCTIVE_SYNERGY_BONUS 45 -> 40 [AOD-01] moved it only 381.9 -> 377.2: its height here
comes from the boss (wind anomaly state, abloom), not the AoD synergy.

**To resolve after the 3.4 release** (owner: no upheavals this close to release).

**Widened 2026-11-25 (owner).** After the element re-fit [SHILL-03], AoD sits **over** the best Remielle
team on three bosses. Calibrated, best line each, bands relative to AoD:

| Boss | Best Remielle line | AoD | Owner |
|----|----|----|----|
| Discordant Solo | 437.3 (−3.4) | 469.4 | **bug.** Aria/Velina/Remielle is the ideal team there |
| Scorched Horizon | 432.5 (−1.8) | 448.3 | **bug.** Promeia/Velina/Remielle is the ideal team there |
| Sanguine Sweeper | 373.8 (−5.6) | 421.4 | possibly legitimate, at least until Kafka is available |

**Post-shill-round walk (2026-11-26):** Horizon got worse. Full AoD is now #1 at 448.3, over
Promeia/Remielle/Vivian 432.5 and Promeia/Remielle/Velina 417.3.

* Owner: the top slots should be Promeia with Velina or Vivian plus Remielle, "literally the teams this
  boss was made for". AoD shouldn't even be close.
* **Sweeper** shows the same symptom: AoD's lead over the next team (Kafka/Vivian 378.5) is about
  5.5 bands. It is more explainable there, but the size of the gap points at the same problem.
* The off-element waiver [SHILL-03] relieves Aria (ether) on anomaly +2 bosses, so it is a suspect
  here alongside AoD's sizing.

Rankings TEST 94 (re-specified 2026-11-25) tolerates these through its average and >75% rule; this
issue owns the per-boss fix.

**Re-measured 2026-11-29**, after the off-element waiver went from half to a fifth [SHILL-03]:

| Boss | Full AoD | Best Remielle or Kafka line | Gap |
|----|----|----|----|
| Scorched Horizon | 438.1 #1 | Promeia/Remielle/Vivian 433.2 | 4.9 (was 15.8) |
| Discordant Solo | 470.2 #1 | Aria/Remielle/Velina 438.1 | 32.1 (unchanged: Aria is on-element there) |
| Sanguine Sweeper | 422.1 #1 | Kafka/Vivian/Yuzuha 411.9 | 10.2 (was about 43; Kafka rose [DISO-02]) |

The waiver was half the Horizon story. Solo is untouched by it, so its gap comes from AoD itself or the boss.

## Reproduction

Preview calibration, Horizon board, Full AoD vs the anomaly lines listed above.

## Diagnosis

Not investigated beyond the synergy-trim probe (2026-11-22, `matchups/top-teams-review.md`).

## Resolution

-
