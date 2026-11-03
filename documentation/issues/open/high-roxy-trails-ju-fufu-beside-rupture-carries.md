---
id: SCORE-149
title: Roxy trails Ju Fufu as a stunner for every rupture carry except Yixuan
priority: high
area: scoring
status: open
opened: 2026-11-02
tags: []
---

## Symptom

Owner: for rupture carries other than Yixuan, Roxy may seemingly be the better stunner than Ju
Fufu. The engine has it the other way round by 12–15 points on the neutral boss (each beside
Lucia, measured after Ju Fufu's pre-P6 baseline, `[BUFF-13]`):

| Carry | Roxy | Ju Fufu | Norma (best) |
|----|----|----|----|
| Yidhari | 395.7 | **408.2** | 433.3 |
| Banyue | 378.7 | **391.2** | 416.3 |
| Komano | 298.7 | **311.2** | 336.3 |
| Starlight Billy | 396.2 | **410.7** | 433.9 |
| Yixuan | 455.2 | 454.6 | 492.8 |

Yixuan is the one where they are level, which the owner accepts.

This may very well be a case where emergent behavior proves to be right and Ju Fufu is indeed better than Roxy based on her mechanics, 
although that would still need to explain why they are closer for Yixuan than for the others. A full breakdown is likely required that 
can then be analyzed by the owner to assess what may be correct or incorrect. 

## Not caused by the Ju Fufu baseline

The inversion predates it. Before the baseline change Ju Fufu/Yidhari/Lucia was 407 against
Roxy's 396 — then held up by Ju Fufu's `synergy.tags: ["rupture"]` (+15 per rupture teammate).
Removing the tag and adding her real chain and ultimate buffs left her roughly where she was. So
this is Roxy being under-credited beside rupture carries, not Ju Fufu being over-credited.

## Diagnosis

Re-measured 2026-11-03, after [BUFF-03], [BUFF-13], [PIPE-05] and [BUFF-14], on the neutral boss,
each beside Lucia. Teamwork is ×1.000 on all ten teams, so every gap is raw score.

| Carry | Roxy | Ju Fufu | Ju Fufu − Roxy |
|----|----|----|----|
| Yidhari / Banyue / Komano | 395.7 / 378.7 / 298.7 | 404.8 / 387.8 / 307.8 | +9.1 each |
| Starlight Billy | 396.2 | 407.9 | +11.7 |
| Yixuan | 455.2 | 446.0 | −9.2 |

### The owner's model of the matchup

Every rupture carry wants the stun window: they are crit carries, as attackers and armorers are,
and the window's stun modifier (30–130% by boss) is where their burst lands. An unannotated
carry still has a full DPS ultimate and chain attack; see
[damage-and-burst](../../data-model/damage-and-burst.md) ("Unannotated does not mean zero").
Roxy is on-field by the stunner default.

* **Window length vs damage ceiling.** Roxy's recovery debuff lengthens the window. Ju Fufu's
  ultimate buff raises what fits in a normal-length one. Yixuan is greedy: two ultimates, each
  followed by a long enhanced attack, so she values the longer window most *and* takes Ju Fufu's
  ultimate buff twice. A plain carry bursts with one chain and one ultimate, so both effects are
  smaller.
* **Crit and stun multiplier.** Looked up: Roxy gives CD +40% and stun multiplier +30%; Ju Fufu
  gives CD +50%. Ju Fufu's chain-damage buff (+20%) is separate: Roxy has no equivalent.
* **Field time vs own damage.** Ju Fufu cedes the field; Roxy deals more damage herself and adds
  a damage buff. These roughly balance.

So for Yixuan the two should be close, with either ahead by a small margin.

### The engine's numbers on the same three axes

Points each stunner earns. Every other item is identical between the two teams.

| Axis | Items | Yidhari: Roxy | Yidhari: Ju Fufu | Yixuan: Roxy | Yixuan: Ju Fufu |
|----|----|----|----|----|----|
| Window length | recovery, stun-infra, stun-emergence | 10.0 (4.0 + 3.0 + 3.0) | 2.0 (— + 1.0 + 1.0) | **34.5** (23.1 + 3.0 + 8.4) | 3.8 (— + 1.0 + 2.8) |
| Damage ceiling | ultimate buff, ultimate provision, ultimate need | — | 9.8 (2.0 + 7.8 + —) | — | 14.2 (4.0 + 8.6 + 1.6) |
| Stun multiplier vs crit + chains | stun-multiplier, cd, chain buff | 8.2 (4.0 + 4.2 + —) | **15.6** (— + 5.6 + 10.0) | 8.2 | **15.6** |
| Field time vs own damage | tier, dmg buff, wind anomaly, field time | 15.8 (13 + 1.5 + 1.3 + 0) | 15.0 (5 + — + — + 10) | 15.8 | 15.0 |
| Other | ultimate buff to Lucia | — | 0.7 | — | 0.7 |
| **Total** | | **34.0** | **43.1** | **58.5** | **49.3** |

On Starlight Billy, Ju Fufu's chain buff is 13.0 (his `chain: 2`); everything else matches Yidhari.

**Where the engine departs from the model:**

1. **Crit and stun multiplier.** Excluding the chain buff, the engine has Roxy 8.2 (cd 4.2 +
   stun-multiplier 4.0) against Ju Fufu 5.6 (cd only). With the looked-up values Roxy should lead
   here (CD 40% + stun multiplier 30%, against CD 50%), so this axis is not an engine fault. Her
   `cd` should be 4 (below), which raises her to 9.6. CD is still priced linearly in weight, so 4
   earns 4/3 of 3: the same ordinal-weight shape [BUFF-03] fixed for chain buffs.
2. **Window vs ceiling on Yixuan.** The model has Ju Fufu's doubled ultimate buff roughly
   offsetting Roxy's longer window. The engine pays Roxy's window 34.5 against Ju Fufu's 3.8 plus
   her ceiling 14.2 (18.0 in all). Her ultimate buff itself is only 4.0, against Roxy's recovery
   credit of 23.1. `MULT.ULTIMATES_BUFF` is
   held at 1 by the TEST 4 Nightmare ladder ([BUFF-13]).

(2) still decides Yixuan.

### Looked-up buff values

The owner looked up the in-game values on 2026-11-03. They now live in
[buff weights](../../data-model/buff-weights.md), with the declared weights that disagree.

**What this means for the issue.** Roxy's `cd` should be 4. Her stun multiplier (30%) is in line
with her peers at 2. At current pricing, `cd: 4` adds 1.4 to her credit into every carry:
plain carries Roxy 35.4 vs Ju Fufu 43.1, Yixuan Roxy 59.9 vs Ju Fufu 49.3.

## Resolution

`-`
