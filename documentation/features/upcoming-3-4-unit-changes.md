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
| Stun multiplier | none | 25% | add `stun-multiplier: 1` |
| Chain-attack damage | 20% | 30% | `chains` 1 → **3** (owner) |
| Ultimate damage | 40% | 70% | `ultimates` 2 → **4**, super-defining (owner) |

Pricing notes:

* **The 25% stun modifier (beta 3.4.3).** The English text calls it "Daze Vulnerability". That is a
  poor translation: the original Chinese makes it the stun modifier (owner, 2026-11-08). In rev 20053876
  it sat in her P6. In 3.4.3 it moved to her **Additional Ability**, which needs an Attack or Rupture
  teammate, so it is base kit from 3.4 on. A plain `stun-multiplier: 1` is right: like every
  Additional Ability it is assumed active, because a team that breaks her join is illegal and never
  scored ([investment assumptions](../concepts/investment-assumptions.md)).

* **Chain buff.** Weight 3 is priced at Koleda's 35% (`CHAIN_BUFF_WORTH[3]` = 1.75), slightly above the
  real 30%. That's the owner's ruling, and accepted.
* **Ultimate buff.** It is priced linearly in weight ([BUFF-13]), so weight 4 pays twice what today's
  40% does, where the real ratio is 70/40 = 1.75. The owner rated it super-defining, so the extra is
  accepted.

**Tier.** Owner's expectation: Ju Fufu is reclassified **T1.5 → T0.5**, as a good general stunner
for players without Norma, not only as an ultimate buffer. Early playtesting on the pre-3.4.3 build
suggested she was the best stunner for Sunbringer; since 3.4.3 she isn't (owner). Her `join` has no
armorer option, so she could only run beside Sunbringer as FLEX, without her stun modifier. Sunbringer
still values her other buffs, but Roxy is the best stunner for her.

**Pull engine.** Ju Fufu at P6 is worth pulling as a general stunner. Her ultimate buff is still
the thing that sets her apart, so the pull engine should weigh a huge ultimate buffer (`buffs.ultimates`
4) in its recommendations for rosters that own a high-power ultimate engine (Yixuan, Seed, and
YSG's double ultimate), not merely surface it as a tip. [CONFIRM: the shape of that credit when
this is implemented]

### Projected impact

This is what the engine predicts, so early playtesting can confirm or contradict it. It was
projected on 2026-11-05 on an in-memory copy of the units, before any data change. Each team is a
stunner, the carry and the named partner. Each P6 column applies the P6 data at a different tier:
today's T1.5, then T1, then the expected T0.5.

**Ju Fufu's rank among the carry's stunners:**

| Carry, partner | Boss | P0 | P6, T1.5 | P6, T1 | P6, T0.5 |
|----|----|----|----|----|----|
| Yixuan, Lucia | Miasma Priest | #4 | #3 | #3 | #3 |
| Yixuan, Lucia | UCC | #4 | #3 | #3 | #3 |
| Starlight Billy, Lucia | The Defiler | #3 | #3 | #2 | **#1** |
| Starlight Billy, Lucia | Thrall & Sobek | #4 | #3 | #2 | **#1** |
| Yidhari, Lucia | Thrall & Sobek | #4 | #3 | #3 | #2 |
| Yidhari, Lucia | Wandering Hunter | #2 | #2 | #2 | **#1** |
| Banyue, Lucia | Notorious Pompey | #3 | #2 | #2 | **#1** |
| Banyue, Lucia | Wandering Hunter | #2 | #2 | #2 | **#1** |
| Sunbringer, Robin (FLEX) | Kusarikku | #6 | #4 | #4 | #4 |
| Sunbringer, Robin (FLEX) | Blasphemer | #5 | #4 | #4 | #4 |
| Evelyn, Astra | Notorious Pompey | #4 | #4 | #3 | #2 |
| Evelyn, Sunna | Blasphemer | #4 | #4 | #3 | #2 |
| Seed, Orphie | The Defiler | #4 | #2 | #2 | #2 |
| Seed, Orphie | UCC | #4 | #2 | **#1** | **#1** |

**Top of each ladder at P6, T0.5:**

| Carry, partner | Boss | Scores |
|----|----|----|
| Yixuan, Lucia | Miasma Priest | Dialyn 565.3, Norma 550.1, **Ju Fufu 536.4**, Roxy 514.2 |
| Yixuan, Lucia | UCC | Dialyn 554.3, Norma 539.1, **Ju Fufu 525.4**, Roxy 503.2 |
| Starlight Billy, Lucia | The Defiler | **Ju Fufu 486.8**, Dialyn 484.9, Norma 479.7 |
| Starlight Billy, Lucia | Thrall & Sobek | **Ju Fufu 494.8**, Dialyn 492.9, Norma 487.7 |
| Yidhari, Lucia | Thrall & Sobek | Dialyn 492.3, **Ju Fufu 488.5**, Norma 486.9 |
| Yidhari, Lucia | Wandering Hunter | **Ju Fufu 503.5**, Norma 501.9, Koleda 459.9 |
| Banyue, Lucia | Notorious Pompey | **Ju Fufu 490.5**, Norma 488.9, Dialyn 464.3 |
| Banyue, Lucia | Wandering Hunter | **Ju Fufu 486.5**, Norma 484.9, Koleda 442.9 |
| Sunbringer, Robin (FLEX) | Kusarikku | Roxy 507.7, Norma 502.2, Dialyn 498.1, **Ju Fufu 496.1** |
| Sunbringer, Robin (FLEX) | Blasphemer | Roxy 525.7, Norma 520.2, Dialyn 516.1, **Ju Fufu 514.1** |
| Evelyn, Astra | Notorious Pompey | Norma 470.0, **Ju Fufu 439.6**, Dialyn 439.3 |
| Evelyn, Sunna | Blasphemer | Norma 443.1, **Ju Fufu 413.0**, Dialyn 411.3 |
| Seed, Orphie | The Defiler | Dialyn 430.3, **Ju Fufu 422.7**, Trigger 400.1 |
| Seed, Orphie | UCC | **Ju Fufu 411.7**, Dialyn 404.3, Trigger 389.1 |

For YSG (stunner, YSG and partner):

| Boss | Ju Fufu teams, P0 → P6 T0.5 | What changes |
|----|----|----|
| Primordial Nightmare | Ju Fufu/YSG/Sunna 450.3 → **475.0**; Ju Fufu/YSG/Zhao 424.6 → **449.3** | Both pass the double-support lines below Zhao/Sunna (476.5): YSG/Astra/Sunna 453.6 and YSG/Zhao/Astra 426.8. Ju Fufu/YSG/Sunna ends 1.5 under Zhao/Sunna |
| Thrall & Sobek | Ju Fufu/YSG/Sunna 453.2 → 477.9 | Still under every double-support line (YSG/Zhao/Astra 485.8) |

**What to watch in playtesting:**

* **Yixuan:** the engine keeps Ju Fufu third at every tier, about 14 under Norma and 29 under Dialyn
  at T0.5. If playtests put her level with or above Dialyn for Yixuan, the engine is undercrediting
  her ultimate buff on a double-ultimate carry.
* **Plain rupture carries (Starlight Billy, Yidhari, Banyue):** at T0.5 she edges Dialyn or Norma
  for #1 by under 2 points, a tie in practice. The tier settles it: she is #2–#3 at T1.5 and T1.
* **Sunbringer (informational only).** Ju Fufu can't legally join Sunbringer, so the engine never
  scores this pairing. FLEX is a rare outlier that isn't modelled precisely (in practice only Nicole,
  and increasingly Rina, are run off their joins). The Sunbringer rows are a hand projection of the
  real game: as a FLEX stunner her Additional Ability, and so her stun modifier, doesn't apply, so the
  rows leave it out. She lands #4 at every P6 tier, about 12 under Roxy at T0.5. Roxy stays Sunbringer's
  best stunner (owner). Before 3.4.3 the modifier sat in her P6 and so applied anywhere, which is why
  early playtests on that build put her first.
* **Evelyn and Seed:** she reaches #2 for Evelyn at T0.5, 0.3 ahead of Dialyn, and #1–#2 for Seed.
  Seed is an ultimate engine, so this is her ultimate buff working as intended.
* **YSG:** a predicted **meta shift**, not an engine fault. Nobody runs Ju Fufu for YSG today. At
  P6 her +70% ultimate damage lands on both of YSG's ultimates, on top of +50% crit damage. On
  Nightmare her teams pass YSG/Astra/Sunna and YSG/Zhao/Astra, and Ju Fufu/YSG/Sunna sits 1.5 under
  YSG/Zhao/Sunna. Watch whether players start running her for YSG.

**Tests that fail with her P6 data.** Measured on 2026-11-05: her P6 data and T0.5 were written into
`units.json` temporarily, all six suites were run, and the file was restored. Calibration was not
regenerated.

Mechanics: **no failures.** TEST 59's chain-buff part used to fail here. It used Ju Fufu's live data as its
"weight 1" fixture, so her P6 weight 3 broke a ratio the pricing rule never changed. Fixed on
2026-11-05: the test now uses synthetic copies of Ju Fufu with pinned weights (`chains: 1,
ultimates: 2` and `chains: 3`), so no roster change can break it. Rechecked with her P6 data applied:
mechanics passes.

Rankings (meta shifts to re-adjudicate):

* **TEST 4** (YSG on Nightmare). The ladder puts Ju Fufu/YSG/Sunna under YSG/Astra/Sunna; at P6 it
  scores 475.0 against 453.6. This is the predicted YSG meta shift above.
* **TEST 7** (Evelyn on Pompey). The accepted ladder is Norma > Dialyn > Lighter > Ju Fufu > Koleda.
  At P6 she passes Lighter (439.6 vs 433.3) and Dialyn by 0.3.
* **TEST 14** (Banyue's support ladder). Norma/Banyue/Lucia must lead; Ju Fufu edges it by 1.6 on
  Pompey and on Wandering Hunter.
* **TEST 101** (Hugo). Ju Fufu/Roxy/Hugo rises above Promeia/Remielle/Velina on Infernal Revenant
  (342.3 vs 322.5). The test compares calibrated scores and calibration was not regenerated for this
  run, so recheck it after regenerating before treating it as real.
* **TEST 105** (Ju Fufu under the YSG double-support lines on the neutral boss). It fails for the
  same reason as TEST 4.
* **TESTs 107–110** (rupture stunner ladders). She passes Roxy for Yixuan on both bosses, and leads
  or ties for #1 on Starlight Billy, Yidhari and Banyue, as in the tables above.

Cohesion fixture (one judgement):

* **evelyn-stunner-ladder-pompey.** This is the same Evelyn ladder as rankings TEST 7, and fails for
  the same reason.

Still passing:

* **TEST 103** (Sunbringer's best team is Roxy/Robin) still passes. The suites score only legal
  teams, and Ju Fufu cannot join Sunbringer.
* Recommendations, plan and bucketing pass.

Her P6 chain and ultimate numbers (+10% / +30% final damage on top of the core 20% / 40%) did not change
in beta 3.4.3, so the projections above still stand.

Doc follow-ups once it lands:

* remove the "Ju Fufu at P0" exception from [unit-object](../data-model/unit-object.md) and
  [buff weights](../data-model/buff-weights.md), and add her P6 rows to the chain, ultimate and
  stun-multiplier tables;
* update the [BUFF-13] notes in [buffs and debuffs](../data-model/buffs-and-debuffs.md).

### Vivian: P6 unlock

Updated for beta 3.4.3 Rev 20291004 (2026-11-08). Rev 20053876's P6 gave only Anomaly Mastery +30,
Abloom DMG +50% and Featherbloom buildup +50%. In 3.4.3 the awakened potential (Starmoon Sonnet)
grew. Earlier 3.4.3 revisions (through at least Rev 20266797) had +30 Anomaly Mastery per stack (+90). Rev 20291004 cut it to +10 per
stack, which brings the total back to the original +30.

| P6 effect (3.4.3 Rev 20291004) | Data change |
|----|----|
| Each Featherbloom: Anomaly Mastery +10, up to 3 stacks (+30), 30s | none: `stats.am` stays 2.5 for now (owner, 2026-11-08); revisit as playtesting deepens |
| Each Featherbloom: whole squad's DMG +8%, up to 3 stacks (+24%), 30s | add `buffs.dmg: 2` (24% is w2 on the general-damage scale) |
| Whole squad's Disorder DMG +15% | `buffs.disorders` 1 → **2**: her +12% Corruption-only buff plus a flat +15% sits between Vivian's old 12% (w1) and Kafka's 35% (w3) |
| Vivian's Abloom DMG +50%; Featherbloom buildup +50% | none: `damage.abloom` is already 3 (may need to be recalibrated at w4 after further playtesting) | 

Featherbloom fires whenever a teammate applies an Attribute Anomaly (her Additional Ability), so the
stacks are easy to hold on an anomaly team. Weights agreed by the owner (2026-11-08), before the
Anomaly Mastery cut.

Rev 20291004 also turns her P6 extra hits on EX Special Attack: Violet Requiem from buildup-only
hits into full-damage hits. That is her own delivery and changes no weight.

Expected to move the anomaly ladders, in particular rankings TESTs 82 (Miyabi), 90 and 93 (Remielle's
third slot) and 97 (Vesper). The squad damage and disorder buffs make her a stronger partner for any non-wind
anomaly carry, not just a better sub-DPS.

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
2. After all four units, run all six suites, reporting both halves.
3. Regenerate both calibrations (`generate-calibration.mjs`, then the same with `-p`) and run
   `calibration-check.mjs`.
4. Take every moved ladder to the owner for adjudication.
5. Mark this spec done.
