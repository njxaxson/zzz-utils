---
id: SCORE-156
title: Free chains pay almost nothing unless the carry declares scaling.chains
priority: high
area: scoring
status: open
opened: 2026-11-16
related: [high-ju-fufu-may-be-overcredited-on-conventional-attackers.md]
---

## Symptom

Norma's headline utility is extra free chains (`utility.chains: 2`). Into most carries it pays
**0.8** (1.0 into Starlight Billy). Every DPS benefits from extra chains, just as every DPS
benefits from extra ultimates, so that's far too low (owner, 2026-11-16).

The engine prices the neighbouring mechanics very differently:

| Supply | Into a carry without a declared need | Into a carry that declares the need |
|----|----|----|
| Norma free chains (`utility.chains: 2`) | 0.8 | 16.8 as `need(chains)`, covering 67% (Evelyn, Sigrid: `scaling.chains: 3`) |
| Ju Fufu chain buff (`buffs.chains: 3`) | 17.5 to every carry; 22.8 with `damage.chain: 2` (Billy), 25.4 into Evelyn | the same |
| Dialyn free ultimate (`utility.ultimates: 3`) | 23.4 to every carry | plus `need(ultimates)` 19.2 into Yixuan |

So a buff to existing chains, and free ultimates, both pay a baseline to every carry. Free chains
pay only when the carry declares a chain appetite. Only Evelyn and Sigrid declare
`scaling.chains`, which is why they are the only modern attackers that prefer Norma over Ju Fufu.

Astra is the other `utility.chains` supplier (2), and pays 0.8 too. Her scores are likely
affected the same way.

## Reproduction

```bash
node -e "import('./lib/data.js').then(async d=>{const {units,bosses}=await d.loadAllData();const s=await import('./app/public/lib/common/team-scorer.js');const U=n=>units.find(u=>u.name===n);for(const t of [['Norma','Banyue','Lucia'],['Ju Fufu','Banyue','Lucia'],['Norma','Evelyn','Astra']])s.scoreTeamForBoss(t.map(U),bosses.find(b=>b.id==='butcher'),{debug:true})})"
```

Read the `Norma → <carry>: chains` line against `Ju Fufu → <carry>: chain-buff`, and the
`need(chains)` line for Evelyn.

## Diagnosis

Measured 2026-11-17, in memory, calibration regenerated per variant; nothing landed.

**One constant.** Free chains are priced `utility.chains × getChainMagnitude × MULT.CHAINS_PROVISION`,
and `CHAINS_PROVISION` is **0.4**. So Norma's two chains pay 2 × 1.0 × 0.4 = 0.8 into a plain
carry, where Dialyn's free ultimates pay 3 × 1.0 × 7.8 = 23.4.

**Raising it is the strongest single lever on the 3.4 ladders.** Scoreboard (best team per carry,
calibrated) at each rate:

| `CHAINS_PROVISION` | Thrall order | Revenant top | Ju Fufu / Norma / Dialyn wins for Severian |
|----|----|----|----|
| 0.4 (today) | YSG, Severian, Billy, Yidhari, **Sigrid** | Severian, **Miyabi**, Sigrid, Yidhari | 11 / 0 / 3 |
| 2 | YSG, Severian, Billy, Sigrid, Yidhari | Severian, **Miyabi**, Sigrid, Yidhari | 11 / 0 / 3 |
| 4 | YSG, Severian ≈ Sigrid, Billy, Yidhari | Severian, Sigrid, Miyabi, Yidhari | 8 / 3 / 3 |
| 6 | YSG, Sigrid, Severian, Billy, Yidhari | Severian, Sigrid, Miyabi, Yidhari | 4 / 10 / 0 |
| 8 | YSG, Severian ≈ Sigrid, Billy, Yidhari | Severian, Sigrid, Miyabi, Yidhari | 2 / 12 / 0 (Norma now wins almost everything) |

**Cost: owner-pinned ladders that sit within 1–2 points.** New rankings failures:

* at 2: TESTs 4, 14, 95, 109, 110. All are knife-edge, e.g. Roxy/Severian/Sunna 453.8 against
  Norma/Severian/Sunna 454.8 on Thrall (TEST 95).
* at 4: those, plus 9, 61, 83 and 103.
* at 6: those, plus 15, 82 and 92.

**Astra rides along.** She also declares `utility.chains: 2`, so every rate above 2 lifts her
over Sunna and Yuzuha in the support ladders (TESTs 9, 15, 82, 83, 92). Whether Astra's chains
should be worth what Norma's are is the open question this fix turns on.

**The chain need after the burst re-tag (2026-11-17).** Norma (1) and Starlight Billy (1) now
declare `scaling.chains`. A weight-1 chain need is paid at the full need rate: 2 free chains × 1 ×
7 = **14**.

* That is all of Norma's 12.5 lead over Dialyn beside Starlight Billy/Lucia on Thrall. Recovery is
  identical from both (8.1).
* It is also why Norma beats Roxy beside Severian on wind-weak Thrall: Astra pays Norma 14
  through `need(chains)`, while Severian himself gets more from Roxy (31.4) than from Norma (28.5).

**Owner's likely direction (to investigate, not yet ruled):** scale the chain-need rate with
weight: full at 3, two-thirds at 2, one-third at 1. Measured in memory:

| Effect | Result |
|----|----|
| Norma's lead over Dialyn beside Starlight Billy | 12.5 → **1.8** |
| Norma vs Roxy beside Severian on Thrall | +9.4 → **+0.1** (Roxy should win on wind-weak) |
| Norma vs Roxy beside Severian on Marionettes | +26.6 → +17.3 |
| Norma/Pyrois/Astra | **−28**: Pyrois's weight 2 costs a third |
| New rankings failures | none |

### Stage 1 diagnosis (2026-11-17, in memory; nothing landed)

All three stunner-credit issues were measured together. Each option has a recalibrated
scoreboard and a full rankings run. Neutral-boss anatomy of what each stunner gives a carry:

| Stunner | Main lines (into Severian, Sigrid, Pyrois, Soldier 11, Nekomata, Evelyn, Starlight Billy, Yidhari) |
|----|----|
| Ju Fufu | chain buff **17.5–25.4**, ultimate energy 7.8–11.7, crit damage 7.0, ultimate buff 3.4–5.4, stun ~6; about 47–55 to every crit carry |
| Norma | free chains **0.8–1.2**, recovery 4–36 (scales with the carry's burst and greed), chain need 1.8–21.4, plus 12.6 ATK received as a sub-DPS |
| Dialyn | free ultimates 23.4–35.1, recovery as Norma, dmg 6 |

**The core inconsistency:** a +30% chain-attack buff pays 17.5–25, while two whole extra chain
attacks pay about 1. A principled anchor comes from the burst-weights data: a typical chain
multiplier (~1340%) is ~0.38× a typical ultimate (~3500%). Dialyn's free ultimates pay 7.8 per
point, so free chains at the same rate per unit of damage would be **`CHAINS_PROVISION` ≈ 3.0**.

| Option | Revenant: Severian − Sigrid / Yidhari vs Miyabi | Thrall: Severian / Sigrid / Starlight Billy | Severian's best stunner (JF/Norma/Dialyn) | New rankings failures |
|----|----|----|----|----|
| today | 25.5 / 380.5 vs 396.8 | 387 / 365 / 368 | 11 / 0 / 3 | — |
| A: free chains 3.0 | 18.6 / 383.7 | **385 / 381 / 372** | 11 / 0 / 3 | 4, 9, 14, 61, 83, 95, 103, 109, 110 |
| B: A + Ju Fufu chain buff priced at 30% (1.5) | 13.6 / 383.8 | 385 / 381 / 372 | 8 / 3 / 3 | same as A |
| C: A + `CHAINS_BUFF` 10 → 7 | **8.1** / 383.8 | 385 / 381 / 372 | **5 / 4 / 5** | A + TEST 7 |
| D: A + stunner sub-DPS own burst (10 × burst weight) | 10.4 / **388.2** | 384 / **388** / 377 | 5 / 6 / 3 | A + TEST 107 |
| E0: A, Astra's free chains at 0.4 | 18.6 / 383.7 | 387 / 372 / 372 | 11 / 0 / 3 | 14, 61, 95, 103, 109, 110 |

**Readings:**

* Raising free chains is what fixes Thrall, and it is also what causes the core test fallout.
  Those stunner ladders (TESTs 14, 109 and 110 Ju Fufu over Norma on rupture carries; 61 the
  Norma/Dialyn band; 95 Roxy over Norma; 103 Roxy over Norma for Sunbringer) were pinned while two
  free chains were worth ~1.
* Astra also supplies `utility.chains: 2`. Lifting her too causes TESTs 4, 9 and 83 (Astra over
  Sunna). Her chain comes from her ultimate, so it may deserve a different rate. Excluding her
  costs Sigrid ~8 on Thrall.
* The Ju Fufu chain-buff levers (B, C) are what close the Revenant Severian–Sigrid gap and
  rebalance Severian's stunner choice.
* A sub-DPS own-burst credit (SCORE-157) only matters at ~10, and there it overshoots: Pyrois and
  Nekomata go all-Norma, Norma passes Ju Fufu by ~15 on rupture, and Norma tops Sunbringer on
  Kusarikku. At 3–5 it moves almost nothing.
* No option gets Yidhari level with Miyabi on Revenant; D comes closest (8.6 short).

## Resolution

**Applied 2026-11-17 (owner): option A.** `CHAINS_PROVISION` 0.4 → **3.0**, ULTIMATES_PROVISION scaled
by the chain:ultimate multiplier ratio (~0.38). It applies to both free-chain suppliers, Norma and
Astra (owner: Astra gets the same credit). 12,690 rows moved, all with Norma or Astra, all up,
0 exceptions.

* Owner ruling: **Norma >= Ju Fufu beside rupture carries** is correct. Rankings TESTs 14, 109
  and 110 were re-pinned (Norma leads by ~4.4 on-element too); the old "rupture element flip" was
  an artefact of free chains paying ~1.
* Fallout: rankings TESTs 4, 9, 83 and 103 are settled and TEST 101 passes again. Still open:
  TEST 61 (Norma vs Dialyn beside Starlight Billy, parked) and TEST 95 (Scorched Horizon only).
* **Free chains go to the primary DPS only (owner, 2026-11-17).** They are a limited resource:
  Astra's two chains can go to Severian *or* to Norma, never both. Until this fix the engine paid
  them in full to every damage dealer, sub-DPS included, and into Norma's own chain need, so Astra
  and Norma were double-provisioned. Fixed in the provision credit, the cohesion relevance and the
  need channel (Norma's `converts` of quick assists into chains is her own kit and still counts).
  2,572 rows moved, all Norma or Astra teams, all down (Norma/X/Astra by 12.5), 0 exceptions.
  Rankings TEST 83 passes again (Sunna wins 56% of attack cores, was 50%); TESTs 9 and 103 were
  re-pinned on the owner's rulings.
**This issue is about free chains, not about Ju Fufu.** Its acceptance view is the Norma column:
free chains now pay every primary carry, and Norma is the best stunner on every boss for Sigrid,
Evelyn, Starlight Billy and Yidhari, and on 8 of 13 for Pyrois (was 0). The "Ju Fufu is best
everywhere" complaint is [SCORE-158]; its table, re-measured after this fix, is there.

* Ju Fufu's side is [SCORE-158]. The principled fix there (price her chain buff at her real 30%,
  with Koleda on a new 35% rung) was measured and awaits the owner's go.
