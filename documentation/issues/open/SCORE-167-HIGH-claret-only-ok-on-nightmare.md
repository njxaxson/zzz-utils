---
id: SCORE-167
title: Claret scores only OK on Primordial Nightmare; she should beat Evelyn and approach Severian
priority: high
area: scoring
status: open
opened: 2026-11-23
tags: [ARM-07, ELEM-01]
related: [SCORE-165-HIGH-phoenix-only-level-with-evelyn-on-pompey.md]
---

## Symptom

Final pre-release walk: on Primordial Nightmare (weak physical, resists ice and ether, attack shill,
anti rupture and anomaly, assists 0, control 1) the best Claret line is Roxy/Claret/Rina 285.0 (#57, OK).
Evelyn, also off-element, is Norma/Evelyn/Astra 296.2 (Good) and Severian Dialyn/Severian/Sunna 301.4
(Good). Owner: Claret should be Good for the same reason Evelyn is (off-element DPS with plenty of good
support), and she can also answer Nightmare's control skills. She should beat Evelyn by a material
amount and sit closer to Severian. Owner: "this definitely looks like a bug".

**To resolve after the 3.4 release** (owner, who has ideas on the cause).

## Reproduction

Released calibration, Nightmare board: best Claret, Evelyn and Severian lines.

## Diagnosis

Not investigated; owner has notions. Note: with no shill bonus for armorers here and Claret off-element,
none of the armorer credits is engaging her answer to `control`.

Owner highly suspects that the partial detachment of armorer calibration from attack (and just a generally poor alignment of armorer vs. attack scales) is the cause. 

**Measured 2026-11-25 (shill-rating round, calibration phase): not a calibration problem.**

Traced on Nightmare, best lines:

| Team | Raw before factors | Element | Shill factor | Final raw |
|----|----|----|----|----|
| Roxy/Claret/Robin | 420.1 | ×0.88 | ×1.03 (armorer +1) | 380.6 |
| Norma/Evelyn/Astra | 426.8 | ×0.88 | ×1.07 (attack +2) | 401.9 |
| Dialyn/Severian/Sunna | 432.4 | ×0.88 | ×1.07 | 408.0 |

* **Control is credited.** Claret's counter-assist answer to control *is* paid (+17, and Robin +4.3),
  so the old note above no longer holds.
* **Most of the gap is the ratings.** Nightmare rates armorer +1 and attack +2. At armorer +2 Claret
  would reach about 395, still under Evelyn.
* **Calibration can't separate her from Sunbringer.** Armorer shares one factor (pooled into attack,
  [CAL-04]), and Sunbringer is already over-credited (SCORE-169). Lifting armorer's factor would
  widen that; lowering it would bury Claret further.

So the fix is in Claret's raw credit or in Nightmare's armorer rating, not in calibration.

**Post-shill-round walk (2026-11-26).**

| Team | Score | Band |
|----|----|----|
| Dialyn/YSG/Sunna | 418.7 | Excellent |
| Dialyn/Severian/Sunna | 349.0 | Great |
| Roxy/Sunbringer/Robin | 346.1 | Great |
| Norma/Evelyn/Astra | 345.1 | Great |
| Norma/Nekomata/Sunna | 330.1 | Great |
| Roxy/Claret/Robin | **308.6** | **Good** (was OK, 285.0) |

Owner:

* Claret's placement is now fine. She should probably edge Seed + Orphie (308.7, 0.1 above).
* Evelyn being so much better than Claret is a very significant red flag. It reads as Evelyn
  over-credit (see SCORE-174, greedy 3).
* **Expected board:** Excellent is YSG only; Great is Severian, Sunbringer and Nekomata; Evelyn
  should fall out of Great.

## Resolution

-
