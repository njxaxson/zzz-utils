# Buff weights: in-game values to declared weight

What weight a `buffs` / `debuffs` entry **should** carry, given the in-game value. Use it when
modelling a new unit, and when checking an existing one. The keys themselves are defined in
[buffs and debuffs](buffs-and-debuffs.md).

The owner looked the values up on 2026-11-03. Units with the same value share a row. Values are for
the potential the data models. Ju Fufu's P6 is out of scope until her baseline is settled.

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
| +25% | 1 | none today |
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
| +20% | 2 | Lucia, Norma, Astra |
| +25% | 2 | Nangong, Seed |
| +30% | 3 | Pulchra |
| +35% | 3 | Koleda |
| +40% | 4 | Dialyn, Zhao |

## ATK (flat) — `buffs.atk`

| In-game | Weight | Units |
|----|----|----|
| +576 to +700 | 2 | Rina (576), Lucy (600), Orphie (700) |
| +1000 to +1200 | 3 | Zhao, Seed, Soukaku, Caesar (1000); Sunna (1050); Astra, Yuzuha (1200) |
| +1600 | 4 | Remielle (at full condition; her `atk` is conditional) |

## Chain-attack damage — `buffs.chains`

Its own scale, set by its two suppliers ([BUFF-03]). `CHAIN_BUFF_WORTH` prices each weight by its
percentage relative to 20%.

| In-game | Weight | Units |
|----|----|----|
| +20% | 1 | Ju Fufu |
| +25% | 2 | none today |
| +35% | 3 | Koleda, at every potential |

## Ultimate damage — `buffs.ultimates`

Its own scale, set by its one supplier ([BUFF-13]).

| In-game | Weight | Units |
|----|----|----|
| +40% | 2 | Ju Fufu |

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

## Not yet looked up

Anomaly buildup (`buildup`) and proc damage (`anomaly:<element>`).
