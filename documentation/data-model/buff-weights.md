# Buff weights: in-game values to declared weight

What weight a `buffs` / `debuffs` entry **should** carry, given the in-game value. Use it when
modelling a new unit, and when checking an existing one. The keys themselves are defined in
[buffs and debuffs](buffs-and-debuffs.md).

Values are read at the investment the model assumes: P6 where a potential vision exists, S-ranks at
M0, A-ranks at M6W5. See [investment assumptions](../concepts/investment-assumptions.md).

The owner looked the values up on 2026-11-03. Units with the same value share a row. Ju Fufu moved to
P6 at 3.4 (2026-11-11).

## How weights are set

**Weights are relative within a category.** A common shape for percentage modifiers is:

| Weight | Percentage |
|----|----|
| 1 | 10–15% |
| 2 | 20–25% |
| 3 | 30–35% |
| 4 | 40%+ |

Not every category follows it:
- **Narrow ranges get their own scale.** Stun multipliers all sit between 25% and 45%, so they step 5% per weight.
- **Categories with few suppliers are scaled against themselves.** Only Koleda and Ju Fufu buff chain attacks, and only Ju Fufu buffs ultimates.
- **Flat values have their own bands.** ATK is one.

So read the category's table, not the generic ladder.

A weight is only an ordinal label; how much it is worth is the engine's business. For example,
`CHAIN_BUFF_WORTH` prices chain buffs by percentage ([BUFF-03]).

For narrow, specialized mechanics where modeling the nuance would overcomplicate the implementation, 
the model deliberately folds some narrow near-equivalent mechanics into one key rather than add a key per mechanic. 
For example, a buildup-RES debuff counts as a buildup buff; an abloom DEF-ignore that rides with a damage buff
counts toward that abloom buff's weight. 

## Crit damage — `buffs.cd`

| In-game | Weight | Units |
|----|----|----|
| +10% | 1 | Lucy |
| +20% | 2 | Astra |
| +30% | 3 | Lucia, Seed |
| +35% | 3 | Koleda |
| +40% | 4 | Cissia, Roxy |
| +50% | 5 | Ju Fufu |

## Stun multiplier — `buffs.stun-multiplier`

A clean 5% step per weight. The engine prices it by percentage ([BUFF-15]).

| In-game | Weight | Units |
|----|----|----|
| +20–25% | 1 | Ju Fufu (her Additional Ability from 3.4; 20% since beta 3.4.4, still the bottom rung) |
| +30% | 2 | Dialyn, Roxy, Norma, Nangong, Sunna |
| +35% | 3 | Trigger, Lycaon |
| +40–45% in practice | 4 | Qingyi: 4% per stack up to 20 stacks (80%), but her kit rarely reaches the cap |

## Stun recovery — `debuffs.recovery`

Lengthens the stun window.

| In-game | Weight | Units |
|----|----|----|
| +2s | 2 | Dialyn, Roxy, Norma |
| +3s | 3 | Lighter, Nangong |

## General damage — `buffs.dmg`

| In-game | Weight | Units |
|----|----|----|
| +8% | 1 | Roxy |
| +15% | 1 | Yuzuha |
| +18% | 1 | Remielle |
| +20% | 2 | Lucia, Norma, Astra, Robin (beta 3.4.4; was +25%) |
| +25% | 2 | Nangong, Seed |
| +30% | 3 | Pulchra |
| +35% | 3 | Koleda; Trigger (the part of her stun multiplier that applies outside stun, [BUFF-19]) |
| +40% | 4 | Dialyn, Zhao |
| +30% | **6** (tuned) | Severian, only to self, only beside another wind unit |

Severian's weight is **deliberately above** his +30%. It is tuned so that Roxy, whose wind turns
the buff on, beats Norma beside him on wind-weak bosses (rankings TEST 95; owner, 2026-11-17).
The buff is self-only and conditional on a second wind unit, so the extra reaches only Severian
teams with Roxy or Velina: 719 rows moved, all of them such teams.

## ATK (flat) — `buffs.atk`

| In-game | Weight | Units |
|----|----|----|
| +576 to +800 | 2 | Rina (576, **P6 only**), Lucy (600), Orphie (700), Robin (800 to stun agents) |
| +1000 to +1200 | 3 | Zhao, Seed, Soukaku, Caesar (1000); Sunna (1050); Astra, Yuzuha (1200) |
| +1600 | 4 | Remielle (at full condition; her `atk` is conditional) |

## Chain-attack damage — `buffs.chains`

Its own scale, set by its two suppliers ([BUFF-03]). `CHAIN_BUFF_WORTH` prices each weight by its
percentage relative to 20%.

| In-game | Weight | Units |
|----|----|----|
| +20% | 1 | none today (Ju Fufu before P6) |
| +25% | 2 | none today |
| +30% | 3 | Ju Fufu at P6 |
| +35% | 4 | Koleda, at every potential |

Until 2026-11-17 Koleda's 35% shared weight 3 with Ju Fufu's 30%, so Ju Fufu was paid as 35%.
Weight 3 now means 30% and Koleda moved to 4 (owner, [SCORE-158](../issues/resolved/SCORE-158-HIGH-ju-fufu-may-be-overcredited-on-conventional-attackers.md)).

## Ultimate damage — `buffs.ultimates`

Its own scale, set by its one supplier ([BUFF-13]).

| In-game | Weight | Units |
|----|----|----|
| +40% | 2 | none today (Ju Fufu before P6) |
| +65% | 4 | Ju Fufu at P6 (70% before beta 3.4.4; super-defining, owner; linear pricing pays 2× the old 40%) |

## Crit rate — `buffs.cr`

| In-game | Weight | Units |
|----|----|----|
| +15% | 1 | Nicole |
| +18% | 1 | Cissia |

## Defense shred — `debuffs.defense`

| In-game | Weight | Units |
|----|----|----|
| −25% | 2 | Trigger |
| −40% | 4 | Nicole |

## PEN — `buffs.pen`

| In-game | Weight | Units |
|----|----|----|
| +30% | 3 | Rina |

## Sheer (flat) — `buffs.sheer`

| In-game | Weight | Units |
|----|----|----|
| +540 | 2 | Pan Yinhu |
| +900 | 3 | Lucia |

## Laceration — `buffs.laceration`

Roxy's and Koleda's apply only beside an armorer (conditional `cases`).

| In-game | Weight | Units |
|----|----|----|
| +12% | 1 | Koleda (P6) |
| +20% | 2 | Roxy |
| +25% | 2 | Claret, Sunbringer |

## Element damage buff — `buffs.<element>`

| In-game | Weight | Units |
|----|----|----|
| +20% | 2 | Soukaku (ice) |
| +35% | 3 | Lighter (fire/ice). 1.25% per stack × 20 at base (25%), +0.25% per stack for each 10 Impact above 170. At his typical ~194 Impact that is 1.75% × 20 = 35%; the 75% cap needs ~270 Impact, which is unrealistic. Like all modeling it assumes his join is activated. |
| +25% | 2 | Nicole (ether) |

## Element resistance debuff — `debuffs.<element>`

| In-game | Weight | Units |
|----|----|----|
| −10% | 1 | Soukaku (ice) |
| −15% | 1 | Lighter (fire/ice) |
| −25% | 2 | Cissia (electric), Lycaon (ice) |

## Ultimate provision — `utility.ultimates`

How much of a free ultimate a unit gives a teammate. Weight counts thirds of one: an ultimate costs
3000 decibels, so a 1000-decibel refund is a third. The engine prices it linearly in weight, so
Ju Fufu earns exactly a third of Dialyn's credit into the same carry.

| In-game | Weight | Units |
|----|----|----|
| 1000-decibel refund (⅓ of an ultimate) | 1 | Ju Fufu |
| A free ultimate, granted directly | 3 | Dialyn |


### General damage debuff — `debuffs.dmg`

Increases the damage the enemy takes from the whole squad.

| In-game | Weight | Units |
|----|----|----|
| +20% damage taken  | 2 | Pan Yinhu |
| +25% damage taken | 2 | Caesar |

### Anomaly buildup — `buffs.buildup`

Its own scale: **w1 = 10%, w2 = 15%, w3 = 20%** of Anomaly Buildup Rate (owner). A buildup-RES debuff
counts at its effective rate: through the damage formula a 20% RES cut is worth about a 12% rate buff.

| In-game | Weight | Units |
|----|----|----|
| −20% (≈ +12% rate) | 1 | Seth (owner: undercredited on purpose; matches playtesting) |
| −14% (≈ +9% rate)| 1 | Velina |
| +15% | 2 | Remielle |
| 18% - 20% | 3 | Yuzuha |
| +30% | 3 | Nangong (deliberately undercredited at w3 because it is limited to certain kinds of attacks) |

### Proc damage — `buffs.anomaly:<element>` and `buffs.anomaly`

| In-game | Weight | Units |
|----|----|----|
| +10% | 1 | Rina (not precisely a proc damage buff but close enough to be modeled as one) |
| 36%  | 3 | Grace (two stacks of 18%) |
| Cat's Gaze | 2 | Sunna (alongside anomaly; not precisely a proc damage buff but close enough to be modeled as one) |

### Anomaly crit — `buffs.anomaly-crit` and `buffs.anomaly-crit:<element>`

| In-game | Weight | Units |
|----|----|----|
|  40% crit rate, 50% crit damage | 3 | Jane Doe (physical only) |
|  30-100%+ crit rate, 40% crit damage | 4 | Phoenix (every element; rate depends on her AM but is typically 55% or higher) |
|  100% crit rate at +150% crit damage | 1 | Sunna (alongside anomaly; weighted at 1 because it is an anomaly crit from *Sunna* who is not a DPS, so deliberately underweighted ) |

### Disorder damage — `buffs.disorders`

| In-game | Weight | Units |
|----|----|----|
| +12% direct disorder buff | 1 | Vivian before her P6 |
| +250% disorder multiplier increase; effectively a disorder buff | 2 | Yanagi |
| 18%–20% | 3 | Yuzuha (depends on build) |
| +12% plus +25% at P6 (37%) | 3 | Vivian at P6 (beta 3.4.4) |
| Squad Disorder DMG gains a 50% Stun DMG Multiplier on targets that aren't Stunned (floored at 50% on Stunned ones) | 4 | Kafka (beta 3.4.4; replaced a 100% crit rate / +35% crit damage buff that was w3). Nangong's stuns erode it (owner, 2026-11-15). |

### Abloom — `buffs.abloom`

| In-game | Weight | Units |
|----|----|----|
| +12% buff combined with -40% debuff; around +30–35% net damage increase | 3 | Promeia |

### Aftershock — `buffs.aftershock`

| In-game | Weight | Units |
|----|----|----|
| -25% debuff | 2 | Orphie |
| +25% buff plus aftershock crit damage buff (percentage based on build) | 3 | SAnby |

### DEF buff — `buffs.def`

| In-game | Weight | Units |
|----|----|----|
| +468 | 2 | Rina P6 |
| +800 to +1000 | 3 | Robin |

### Element resistance debuff — `debuffs.<element>`

| In-game | Weight | Units |
|----|----|----|
| Physical RES −0.5% per stack, up to −10% (M2; A-ranks are modelled at M6) | 1 | Corin |

### Chain provision — `utility.chains`

| In-game | Weight | Units |
|----|----|----|
| After her Ultimate, the next two Quick Assists become Chain Attacks | 2 | Astra |
| At 80% Preheated Chamber, her next Hat Trick's Quick Assist becomes a Chain Attack | 2 | Norma |

