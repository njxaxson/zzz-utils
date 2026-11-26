---
id: SCORE-173
title: On-element T0/T0.5 carries on a neutral-archetype boss do not reliably rate Excellent (Severian, Kafka on Typhon)
priority: high
area: scoring
status: open
opened: 2026-11-26
tags: [CAL-05, ELEM-01, SHILL-02]
related: [SCORE-172-HIGH-sigrid-twenty-under-yixuan-on-marionettes.md]
---

## Symptom

**Owner invariant (2026-11-26):** any on-element T0/T0.5 DPS on a boss rating its archetype neutral (0) or
better should rate Excellent. "That's the basics." The only acceptable exception is an archetype mismatch,
such as anomaly on an anti-anomaly boss. Owner: "a serious engine flaw … a bad bug".

Post-shill-round walk, Typhon Slugger (weak electric and wind, resists fire, rates nothing, 3 assists):

| Team | Carry | Score | Rating | Rank | Owner expectation |
|----|----|----|----|----|----|
| Roxy/Claret/Robin | Claret, T0.5 electric armorer | 365.7 | Excellent | #1 | top, Excellent |
| Aria/Remielle/Velina | — | 357.8 | Excellent | #2 | strong, but under Severian, Claret and Kafka/Vivian/Remielle |
| Promeia/Remielle/Velina | — | 353.3 | Great | #3 | as above |
| Roxy/Severian/Sunna | Severian, T0.5 wind attack | 352.4 | **Great** | #4 | **top with Claret, Excellent.** One of his best bosses |
| Kafka/Remielle/Vivian | Kafka, T0.5 electric anomaly (unreleased) | 333.7 | **Great** | #11 | **strong. One of her best matchups** |

Claret, Severian and Kafka are the strongest wind and electric DPS in the game, on an electric- and
wind-weak boss with no archetype mismatch. All three should be Excellent and should lead the board.

This reverses the previous walk (2026-11-23), which had Severian 368.1 #2, ahead of the Velina lines.
SCORE-166 (Kafka) was closed 2026-11-25 on Sweeper and UCC results; this board shows Kafka's Typhon
case is not resolved by the invariant's standard.

**Thrall & Sobek, same walk:** Severian 379.9 (#9) sits under Yidhari 381.1 (#8). Both are Excellent and within
a band, but the owner says it's definitely wrong: Severian was #2 in the approved ladder, after Sigrid.
The owner wonders whether it's the same cause as Typhon. Thrall rates attack +1 and Severian is on-element
(wind).

## Reproduction

```bash
node top-teams.mjs boss typhon 16 3
```

## Diagnosis

Not investigated. Candidates, to measure before changing anything:

* **Calibration anchored on totals** (owner ruling, nuanced-shill round). Each archetype's anchor is now
  set by its +2-rated bosses, so every team on a 0-rated boss lands lower than before. The shill-round
  simulation predicted this, at about −4% attack and −7% anomaly before targets. Typhon rates nothing.
* **The element re-fit** ([ELEM-01] 0.12 → 0.08). On-element carries lost a third of their bonus, while
  off-element and lumen-mixed lines (Aria/Remielle/Velina: Aria is ether) lost less.
* **The 3-assist requirement** may cost Severian's and Kafka's best fillers.
* **A test pinning the invariant** across every boss (on-element T0/T0.5, rating ≥ 0 → Excellent) would
  turn this from a board-by-board flag into a pinned rule.

## Resolution

-
