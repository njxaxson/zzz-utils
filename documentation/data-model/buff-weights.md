# Buff weights: in-game values to declared weight

What weight a `buffs` / `debuffs` entry **should** carry, given the in-game value. Keys are in
[buffs and debuffs](buffs-and-debuffs.md). Values are the owner's lookups, read at the modelled
investment: P6 where a potential vision exists, S-ranks at M0, A-ranks at M6W5
([investment assumptions](../concepts/investment-assumptions.md)).

## How weights are set

**Weights are relative within a category.** A common shape for percentages is 1 = 10–15%,
2 = 20–25%, 3 = 30–35%, 4 = 40%+, but read the category's table:
- **Narrow ranges get their own scale.** Stun multipliers sit between 25% and 45%, so they step 5%.
- **Categories with few suppliers are scaled against themselves** (chain and ultimate buffs).
- **Flat values have their own bands.** ATK is one.

A weight is an ordinal label; its worth is the engine's business ([BUFF-03]). Near-equivalent
mechanics fold into one key: a buildup-RES debuff counts as a buildup buff; an abloom DEF-ignore
riding with a damage buff counts toward that abloom buff's weight.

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

A clean 5% step per weight, priced by percentage ([BUFF-15]).

| In-game | Weight | Units |
|----|----|----|
| +20–25% | 1 | Ju Fufu (Additional Ability, 20%) |
| +30% | 2 | Dialyn, Roxy, Norma, Nangong, Sunna |
| +35% | 3 | Trigger, Lycaon |
| +40–45% in practice | 4 | Qingyi: 4% per stack up to 20 (80%), but her kit rarely reaches the cap |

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
| +20% | 2 | Lucia, Norma, Astra, Robin |
| +25% | 2 | Nangong, Seed |
| +30% | 3 | Pulchra |
| +35% | 3 | Koleda; Trigger (her stun multiplier outside stun, [BUFF-19]) |
| +40% | 4 | Dialyn, Zhao |
| +30% | **6** (tuned) | Severian, only to self, only beside another wind unit |

Severian's weight is **deliberately above** his +30%, so that Roxy, whose wind turns the buff on,
beats Norma beside him on wind-weak bosses (rankings TEST 95; owner ruling).

## ATK (flat) — `buffs.atk`

| In-game | Weight | Units |
|----|----|----|
| +576 to +800 | 2 | Rina (576, **P6 only**), Lucy (600), Orphie (700), Robin (800 to stun agents) |
| +1000 to +1200 | 3 | Zhao, Seed, Soukaku, Caesar (1000); Sunna (1050); Astra, Yuzuha (1200) |
| +1600 | 4 | Remielle (at full condition; her `atk` is conditional) |

## Chain-attack damage — `buffs.chains`

Its own scale, set by its two suppliers ([BUFF-03]); `CHAIN_BUFF_WORTH` prices each weight by
percentage relative to 20%.

| In-game | Weight | Units |
|----|----|----|
| +20% | 1 | none |
| +25% | 2 | none |
| +30% | 3 | Ju Fufu at P6 |
| +35% | 4 | Koleda, at every potential |

## Ultimate damage — `buffs.ultimates`

Its own scale, set by its one supplier ([BUFF-13]).

| In-game | Weight | Units |
|----|----|----|
| +40% | 2 | none (Ju Fufu below P6) |
| +65% | 4 | Ju Fufu at P6 (super-defining, owner) |

## Crit rate — `buffs.cr`

| In-game | Weight | Units |
|----|----|----|
| +15% | 1 | Nicole |
| +18% | 1 | Cissia |

## Defense shred — `debuffs.defense`

| In-game | Weight | Units |
|----|----|----|
| −25% | 2.5 | Trigger |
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
| +35% | 3 | Lighter (fire/ice): 1.25% per stack × 20, +0.25% per stack per 10 Impact above 170; typical ~194 Impact gives 35%. Assumes his join is active |
| +25% | 2 | Nicole (ether) |

## Element resistance debuff — `debuffs.<element>`

| In-game | Weight | Units |
|----|----|----|
| −10% | 1 | Soukaku (ice) |
| Physical RES −0.5% per stack, up to −10% | 1 | Corin |
| −15% | 1 | Lighter (fire/ice) |
| −25% | 2 | Cissia (electric), Lycaon (ice) |

## Ultimate provision — `utility.ultimates`

Weight counts thirds of a free ultimate (3000 decibels), priced linearly.

| In-game | Weight | Units |
|----|----|----|
| 1000-decibel refund (⅓ of an ultimate) | 1 | Ju Fufu |
| A free ultimate, granted directly | 3 | Dialyn |

### General damage debuff — `debuffs.dmg`

Damage the enemy takes from the squad.

| In-game | Weight | Units |
|----|----|----|
| +20% damage taken | 2 | Pan Yinhu |
| +25% damage taken | 2 | Caesar |

### Anomaly buildup — `buffs.buildup`

Its own scale: **w1 = 10%, w2 = 15%, w3 = 20%** of Anomaly Buildup Rate (owner). A buildup-RES
debuff counts at its effective rate.

| In-game | Weight | Units |
|----|----|----|
| −20% (≈ +12% rate) | 1 | Seth (undercredited on purpose, owner; matches playtesting) |
| −14% (≈ +9% rate) | 1 | Velina |
| +15% | 2 | Remielle |
| 18–20% | 3 | Yuzuha |
| +30% | 3 | Nangong (undercredited: limited to certain attacks) |

### Proc damage — `buffs.anomaly:<element>` and `buffs.anomaly`

| In-game | Weight | Units |
|----|----|----|
| +10% | 1 | Rina (close enough to model as proc damage) |
| 36% | 3 | Grace (two stacks of 18%) |
| Cat's Gaze | 2 | Sunna (alongside anomaly; likewise approximated) |

### Anomaly crit — `buffs.anomaly-crit` and `buffs.anomaly-crit:<element>`

| In-game | Weight | Units |
|----|----|----|
| 40% crit rate, 50% crit damage | 3 | Jane Doe (physical only) |
| 30–100%+ crit rate, 40% crit damage | 4 | Phoenix (every element; rate depends on her AM, typically 55%+) |
| 100% crit rate at +150% crit damage | 1 | Sunna (alongside anomaly; low because she is not a DPS) |

### Disorder damage — `buffs.disorders`

| In-game | Weight | Units |
|----|----|----|
| +12% direct disorder buff | 1 | Vivian below P6 |
| +250% disorder multiplier increase; effectively a disorder buff | 2 | Yanagi |
| 18–20% | 3 | Yuzuha (depends on build) |
| +12% plus +25% at P6 (37%) | 3 | Vivian at P6 |
| Squad Disorder DMG gains a 50% Stun DMG Multiplier on non-stunned targets (floored at 50% on stunned) | 4 | Kafka. Nangong's stuns erode it (owner) |

### Abloom — `buffs.abloom`

| In-game | Weight | Units |
|----|----|----|
| +12% buff, −40% debuff; about +30–35% net | 3 | Promeia |

### Aftershock — `buffs.aftershock`

| In-game | Weight | Units |
|----|----|----|
| −25% debuff | 2 | Orphie |
| +25% buff plus aftershock crit damage (build-dependent) | 3 | SAnby |

### DEF buff — `buffs.def`

| In-game | Weight | Units |
|----|----|----|
| +468 | 2 | Rina P6 |
| +800 to +1000 | 3 | Robin |

### Chain provision — `utility.chains`

| In-game | Weight | Units |
|----|----|----|
| After her Ultimate, the next two Quick Assists become Chain Attacks | 2 | Astra |
| At 80% Preheated Chamber, her next Hat Trick's Quick Assist becomes a Chain Attack | 2 | Norma |
