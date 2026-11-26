---
id: SCORE-172
title: Sigrid sits 20 under Yixuan on Marionettes, one of her best bosses; Yixuan looks over-credited
priority: high
area: scoring
status: open
opened: 2026-11-26
tags: [CAL-05, ELEM-01, COMP-05]
related: [SCORE-169-MEDIUM-sunbringer-overcredited-on-revenant.md]
---

## Symptom

Post-shill-round walk (2026-11-26), Notorious Marionettes (weak ice and ether, rates nothing):

| # | Team | Score | Rank |
|----|----|----|----|
| 1 | Dialyn/Yixuan/Lucia | 383.7 | #1 |
| 2 | Aria/Remielle/Velina | 378.5 | #2 |
| 3 | Promeia/Remielle/Velina | 373.7 | #4 |
| 4 | Nangong/Miyabi/Yuzuha | 371.3 | #6 |
| 5 | Norma/Sigrid/Astra | 362.3 | #8 |

Owner: the strength bands are fine, but the rankings are off.

* **Sigrid should top this board.** It is one of her best bosses, and she should handily beat both
  Yixuan and Miyabi. She is 21 points (about 2.6 bands) under Yixuan.
* **Aria/Velina/Remielle should lead Yixuan.** Promeia/Velina/Remielle probably should too, though
  that one is debatable. Both are inside a band today, so it is not a big deal on its own.
* **General note (owner):** Yixuan is over-credited. She is astoundingly strong on her perfect team
  despite being a 2.0 agent, but Season 3 agents are on a different power scale.

This reopens an earlier walk's red flag ("Sigrid too low on Marionettes", 2026-11-19), which the final
pre-3.4 walk had closed: Sigrid 378.8, within a band of Yixuan 383.8.

**More Yixuan over-credit, same walk (2026-11-26):**

* **Discordant Solo** (rupture −1): Dialyn/Yixuan/Lucia 345.4 Great. Owner: at best Good.
* **Thrall:** Excellent off-element; okay, but another sign.
* **Typhon:** over Sigrid and YSG.

See SCORE-174 (greedy plus recovery) as the leading suspect.

## Reproduction

```bash
node top-teams.mjs boss marionettes 16 3
```

## Diagnosis

Measured at the walk. Both carries are on-element, and both lost the same 3.6% of raw score to the
smaller element bonus ([ELEM-01] 0.12 → 0.08). The gap opened in **calibration**:

| Team | Raw score | Calibration factor | Calibrated |
|----|----|----|----|
| Norma/Sigrid/Astra | 490.6 → 473.1 | attack 0.772 → 0.766 | 378.8 → 362.3 |
| Dialyn/Yixuan/Lucia | 567.2 → 546.9 | rupture 0.677 → 0.702 | 383.8 → 383.7 |

Rupture's factor rose 3.7% because its anchor fell. Its top-10 lost the ×5 rupture-shill multiplier
([COMP-05], Priest and Hunter lines), and the smaller element bonus trimmed its on-element tops. That
lift lands on every rupture team, Yixuan included, while attack's factor slipped.

Candidates, not yet measured:

* Yixuan's own raw credit (the owner's "over-credited" read).
* Rupture's place on the power-creep scale [CAL-05]: rupture's ceiling is a Season 2 agent, so its
  target might sit below attack's.
* Sigrid's own credit on an ice-weak boss.
* **Owner idea (2026-11-26), possibly an easy tweak:** rate attack higher on Marionettes (it rates
  nothing today), so the boss favours Sigrid.

## Resolution

-
