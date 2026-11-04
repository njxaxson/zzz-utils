# FEATURE: Upcoming 3.4 changes to existing units

**Status:** prepared, **blocked until Severian is released** (second half of 3.3). Live data has to
match the live game, so none of this goes into `units.json` before then. Preview units (Sunbringer,
Robin, Kafka) are unaffected: they are modelled already, behind `available: false`.

## The changes

### Ju Fufu: P6 unlock

Units are modelled at P6 where a potential vision exists
([investment assumptions](../concepts/investment-assumptions.md)). Ju Fufu is the one transitional
exception, at P0 until her baseline was settled. At 3.4 she moves to P6.

| Buff | P0 (today) | P6 | Data change |
|----|----|----|----|
| Crit damage | 50% | 50% | none (`cd: 5`) |
| Stun multiplier | none | 25% | add `stun-multiplier: 1`. On the 5%-step scale 25% is w1 ([BUFF-15]) |
| Chain-attack damage | 20% | 30% | **[CONFIRM]** see below |
| Ultimate damage | 40% | 70% | **[CONFIRM]** see below |

Decisions needed before release:

* **Chain buff, 30%.** The chain scale (`CHAIN_BUFF_WORTH`, [BUFF-03]) has w1 = 20% (Ju Fufu today),
  w2 = 25% (no supplier) and w3 = 35% (Koleda). 30% has no slot. Either repurpose w2 as 30% (no
  other unit uses it), or add a slot and re-space the scale.
* **Ultimate buff, 70%.** The ultimate-buff scale ([BUFF-13]) has a single point, 40% = w2. Either
  pick a weight for 70%, or price it by percentage the way chain buffs are.
* **Pull tip.** Ju Fufu at P6 is worth recommending for a high-power ultimate engine only, such as
  Yixuan or Seed (owner ruling), not as a general stunner.

Expected to move: her rungs in rankings TESTs 4 (YSG, Nightmare), 7 (Evelyn), 105 (YSG) and 107–110
(rupture ladders), and mechanics TEST 59. Re-adjudicate the ladders; don't tune to fit.

Doc follow-ups once it lands:

* remove the "Ju Fufu at P0" exception from [unit-object](../data-model/unit-object.md) and
  [buff weights](../data-model/buff-weights.md);
* update the [BUFF-13] notes in [buffs and debuffs](../data-model/buffs-and-debuffs.md).

### Vivian: P6 unlock

`stats.am` 2.5 → **3**. Nothing else changes in her data.

Expected to move the anomaly ladders, in particular rankings TESTs 82 (Miyabi), 90 and 93
(Remielle's third slot) and 97 (Vesper).

### Caesar and Seth: Counter Assist

Both gain a Counter Assist at 3.4. Add `mechanics.counterAssist: true` to each ([CTR-02]). It pays
only on bosses that declare `mechanics.control`, and it is a bonus only: a team without a
counter-assister is never penalised. Update the "Who has it" table in
[counter assist](../concepts/counter-assist.md).

If the developers go on to give every defense agent a Counter Assist, as they have signalled, add
`defense` to `COUNTER_ASSIST_ROLES` rather than flagging units one by one.

## Release-day checklist

1. One unit per step. Before each step, run `node score-dump.mjs --preview`. After it, run
   `node score-delta.mjs before after --predict "<unit>"`, which must show zero exceptions.
2. After all four units, run all five suites, reporting both halves.
3. Regenerate both calibrations (`generate-calibration.mjs`, then the same with `-p`) and run
   `calibration-check.mjs`.
4. Take every moved ladder to the owner for adjudication.
5. Mark this spec done.
