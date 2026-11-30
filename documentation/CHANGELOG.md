# Changelog

What shipped, newest first. History, not status: for the current state see [STATUS.md](STATUS.md).

**Rolling window: the last 30 days.** When adding an entry, drop the ones older than 30 days.
Keep each entry short: what changed, why, and the tags that hold the reasoning. Measurements,
row counts and test bookkeeping belong in the commit message, not here. Anything durable (a
ruling, a rejected approach) goes to [adjudications](notes/adjudications.md),
[known pitfalls](notes/known-pitfalls.md) or the owning code note, before the entry ages out.
Older history: `git log -p -- documentation/CHANGELOG.md`.

**Boss walk documented**, 2026-11-25. New [boss walk guide](tooling/boss-walk.md) and `top-teams.mjs` (the walk probe, moved into the repo). Seed (Cissia, Orphie, others) and Remielle/Velina (Phoenix, Aria, Promeia, others) group as named partners plus an others row [WALK-01].

**Robin's aftershock corrected; Nightmare armorer back to 0**, 2026-11-30 (SCORE-175, owner).

* **Robin** `damage.aftershock` 3 → 1: her multipliers are high but her attack stat is rock bottom. The L3
  resisted-support charge (−24 on Nightmare, the only ether-resisting boss) no longer fires; SAnby + Robin
  teams lose 12–22 raw, none of them SAnby's best.
* **Primordial Nightmare** rates attack +1 only; armorer +1 would have put Sunbringer in Excellent.
  Sunbringer 352.7 Great, Severian 324.3, Claret Good → Great 320.8.

**Full AoD trimmed** (SCORE-168), 2026-11-29.

* **AoD synergy** 40 → 35 per member [AOD-01]. Promeia/Remielle/Vivian over AoD on Horizon, Kafka over AoD on Sweeper.
* **Favored units** on one team earn +22, +6, +2 in order [SHILL-05]. Solo: Aria/Remielle/Velina 441 over AoD 440
  (AoD led by 32). Rankings TEST 98 tolerance 25 → 27 (owner).

**Invariant round: rupture no-fuss 50, Kafka's implied disorder need**, 2026-11-29 (SCORE-173, SCORE-172 partly).

* **Rupture no-fuss credit** 18 → 50 [COMP-05], **rupture target** 385 → 394 [CAL-05]. Yidhari, Starlight Billy
  and Banyue Excellent wherever on-element; Yixuan stays Excellent but drops relative to them.
* **Notorious Marionettes** rates attack +1 (owner). Sigrid 376 vs Yixuan 361.
* **Kafka**: her own disorder buff implies a disorder need of 2, paid only when disorders arrive [DISO-02].
  Typhon 334 Great → 363 Excellent. Her vortex teams are unchanged.
* **Off-element waiver** a fifth, was half [SHILL-03]. Evelyn Great on Revenant, Miyabi Great on Fiend, Yixuan Great
  on Hunter; Priest keeps the owner's table.
* **−1 rating** −14%, was −12% [SHILL-02]. Yixuan Good on Solo; Severian Good on Horizon and Girtablullu (accepted).
* **Excellent cutoff** 353.0, was 353.3 [CAL-06]: takes in Claret on Sweeper, and nothing else.
* **New feature idea:** [classification baseline](features/classification-baseline.md).

**Recovery stacking, Sunbringer greedy 2, rupture target 385**, 2026-11-26 (SCORE-174 partly, SCORE-172 partly).

* **Recovery credit** [SCAL-03]: chains and greed are rival reasons for one longer window, so only the stronger
  counts. Evelyn: Excellent → Great on Revenant (352).
* **Sunbringer** is greedy 2 (owner, kit accuracy).
* **Rupture's calibration target** is 385 [CAL-05]. Starlight Billy is Great on Priest (owner accepted);
  Seed/Cissia over Yixuan on Kusarikku; Severian over Yidhari on Thrall.
* **Miyabi on Horizon** [SHILL-04]: on a wind-state boss an anomaly carry whose element can't vortex is
  rated anomaly −1. Nangong/Miyabi/Astra 350 Great → 291 OK.
* **Primordial Nightmare** rates attack +1, armorer +1 (was attack +2): a pre-Season-3 "attack" boss only
  resists the others ([boss design levers](concepts/boss-design-levers.md)). Evelyn 339 Great → 304 Good, under
  Claret (312). Nekomata drops to Good (accepted).
* **Severian** is scored as T0 [PIPE-09] (owner: "REALLY strong"): Nightmare 324 Great, Typhon 364 Excellent.
* **Tried and rejected:** a lower armorer target with an armorer no-fuss credit (known pitfalls).
* **Tests:** mechanics TEST 25's greed-gate fixture now uses Aria (greedy 1, no chains need) instead of
  Sigrid, whose chains need would mask greed. Every suite is green and `KNOWN_RED` is empty.

**Greedy recovery credit trimmed**, 2026-11-26 [SCAL-03] (SCORE-174, partly). A greedy carry now adds 0.67
of its greed to a recovery debuff's credit, not all of it.

* **Fixed:** Kafka over Nangong/Miyabi/Yuzuha on Sweeper, Miyabi Great on Horizon, Evelyn Good and Banyue
  Great on Thrall, and a wider Blasphemer margin for Phoenix.
* **Floor:** the share can't go lower without breaking Miyabi's owner-stated ladder. The [ULT-03] doubling
  stays.
* **Still open:** Yixuan's cross-archetype over-credit (SCORE-172, rupture target) and Evelyn's and
  Sunbringer's remaining over-credit.
* **Tests:** every suite is green.

**Tier shift; Revenant armorer −1; Blasphemer escape hatch retired**, 2026-11-26 (owner: "ironclad principled").

* **Tier shift** [PIPE-09] (`features/tier-shift.md`): `mechanics.tiershift` is the tier the engine scores
  a unit at; the displayed tier is unchanged. Phoenix is scored as T0 and Banyue as T0.5.
* **Revenant** rates armorer −1: Sunbringer 373.1 → 332.6 Great, Claret Good (SCORE-169).
* **The Blasphemer's `shillIntensity: 5`** is gone: Phoenix still leads Sunbringer, 434.5 to 433.0
  (SCORE-171).
* **Carried over:** Phoenix still trails Sunbringer on Pompey, moved to SCORE-174 (greedy).
* **Tests:** mechanics TEST 65 pins the tier shift; every suite is green and `KNOWN_RED` is empty.

**Shill round closed out**, 2026-11-25. SCORE-163 resolved (the round itself); SCORE-164 (Promeia on
Revenant, now OK) and SCORE-166 (Kafka, now Excellent on the Sweeper and viable on UCC) closed by the owner.
SCORE-169 and SCORE-171 linked as one Sunbringer raw-credit problem. Feature spec marked implemented.

**Rankings TEST 94 re-specified**, 2026-11-25 [AOD-01] (owner). The Angels of Delusion test no longer
takes a median over bosses, which had flipped whenever the middle boss changed. It now asserts
per boss:

* **Alice:** AoD at least 3 bands better.
* **Miyabi:** within 1.5 bands on equal footing.
* **Remielle:** at least 3 bands ahead on average, and ahead on more than 75% of bosses.

Bonus unchanged at 40. SCORE-168 widened to AoD over the ideal Remielle teams on Horizon and Solo.
Every suite is green and `KNOWN_RED` is empty.

**Element re-fit: on-archetype beats on-weakness**, 2026-11-25 [ELEM-01] [SHILL-03] (owner principle).

* **Changes:** element rate 0.12 → 0.08; +2 shill 7% → 10%; a carry on its own +2 boss pays half its
  off-element penalty; Priest rates rupture +2; calibration targets anomaly 420 and armorer 405 (a
  pooled archetype may now set its own target on its host's anchor).
* **Priest:** Starlight Billy is Excellent and Banyue Great, level with Pyrois. Aria is in the same
  band as Billy, about 4 ahead, which the owner accepted.
* **Bands:** the top bands grew only on +2 matchups (Good+ 768 → 1,255) and shrank on unrated ones,
  so the cutoffs were kept.
* **Tests:** rankings TEST 94 (AoD sizing) is red, held for the owner.

**Per-archetype calibration targets**, 2026-11-25 [CAL-05] (resolves SCORE-165). Anomaly's best teams land
at 415, the others at 400. Phoenix now leads Evelyn and Banyue on Pompey; no Miyabi team is Excellent on
Revenant. The Blasphemer escape hatch stays (Phoenix and Sunbringer tie without it).

* **SCORE-167** is diagnosed as a raw-credit and rating question, not calibration.
* **Band cutoffs** checked and kept: Excellent 344 → 347, Great 649 → 587, Good 1,185 → 1,110.
* **Tests:** every suite green and `KNOWN_RED` empty.

**Dominant clash; Zhao backfills rupture; two ladders accepted**, 2026-11-25.

* **SCORE-170** [SCAL-09]: `scaling.dominant` on YSG, Sigrid, Severian, Seed and Hugo. Two on one
  team take a ×0.6 factor, so Seed no longer pairs well with Sigrid or Severian.
* **SCORE-145:** Zhao no longer avoids rupture. Her rupture teams rise +40 to a viable OK, and the
  pull engine is unchanged.
* **Owner acceptances:**
  * Starlight Billy may edge Sigrid on Thrall by under a rank band (TEST 112).
  * Claret Great on the Sweeper (TEST 115).
  * TEST 116 is parked in `KNOWN_RED` until SCORE-165.

**Shill factor fitted (first pass)**, 2026-11-25 [SHILL-02].

* **Values:** archetype −1 / +1 / +2 = −12% / +3% / +7%, chosen from a full-corpus sweep with
  calibration refitted per candidate.
* **Rulings, recorded in adjudications:**
  * No Miyabi team is Excellent on Revenant; NMY is Great (rankings TEST 100).
  * A Hugo team with an on-weakness sub-DPS is not Hugo's team (TEST 101 carve-out, now on
    every boss).
* **Still red:** three rankings tests, all calibration drift.
* **Deferred:** Priest's T1 rupture target waits for the calibration phase.

**Shill ratings are scored**, 2026-11-25 [SHILL-02] (resolves SCORE-163's design; fitting pending).
Ratings now price the team through one proportional factor on the element-factor term. The archetype
term comes from the primary carry; role terms are per role fielded (a pseudo-stunner counts one
level down).

* **Retired:** the +8 match, `weak: stun` (+15, now `stun: +1`), the [WEAK-04] blankets (now −1
  ratings), the ×5 rupture-shill multiplier, and [ARCH-05].
* **Ratings:** the owner's table for the spec bosses, mechanical for the rest. Priest and Defiler
  rupture +1, Solo rupture −1, Horizon attack and rupture −1.
* **Viability:** about 13,000 pairs became viable (UCC anomaly, Girtablullu and Aberrant
  non-anomaly, Solo rupture, pseudo-stunner teams on stun +2 bosses). 166 Bad-band teams (old score
  ≤ 27) dropped below zero with the flat credits.
* **Calibration** anchors on totals: attack −4.2%, anomaly −7.0%, rupture +1.4%.
* **Tests:** five rankings tests are red pending the fit; see STATUS.

**Boss shill becomes a rating object**, 2026-11-25 [SHILL-01]. `mechanics.shill` is now
`{ key: −2…+2 }`, and `anti` and the string form are retired. The conversion was mechanical: shill
became +2 and each anti entry −2.

* **Readers updated:** the engine, three pages and the CLIs.
* **Custom boss:** team-recommendations rates deselected archetypes −2 and leaves selected ones
  neutral, and the page's help text now says so.

Scores are identical to the old scorer on the old data (strict and lenient, every variation).
Ratings of ±1 are accepted by the loader but not yet scored.

**Scorer cleanup, score-neutral part**, 2026-11-25 (post-3.4 branch; the first phase of the
nuanced-archetype-shill round):

* L2 tier credit is a per-role table [PIPE-07], and DPS credit shares come from one function
  [PIPE-08].
* Floors are named and share a `floored` helper.
* `scoreBossMatchup` is split into one function per sub-concern.
* The stale soft-cap comments are fixed. The [VTX-04] re-check is still pending.

Byte-identical scores (strict and lenient, preview units, every variation) and identical anchors.

**Round only for display**, 2026-11-25. L2 and L3 terms are no longer rounded mid-calculation;
only the final team score keeps its one-decimal output precision.

* 23,015 rows moved, none by more than 1.3.
* Three near-zero teams crossed the viability line in both directions.
* Anchors are unchanged and every suite passes.

**3.4 first half: Sunbringer and Robin available**, 2026-11-22. Both flipped to `available: true`; every 3.4
tier note now carries a phase (Kafka 2, the rest 1). The released-roster calibration now matches the
preview one (Kafka is not in anomaly's anchor); certification passes; every suite passes.

**Sunbringer scar and greed; Knot of Rebirth; Blasphemer escape hatch**, 2026-11-22. Sunbringer gains
`damage.scar: 3` (ember scar returns ~40% of the burst already dealt, so it multiplies her burst weight
[BURST-02]) and `scaling.greedy: 3`: about +18 calibrated, and a window clash beside Evelyn, Yixuan or
Miyabi. New boss Knot of Rebirth (`knot`, unavailable; fire-weak, armorer shill, anti-anomaly, favours
Sunbringer). The Blasphemer gets `shillIntensity: 5` so Phoenix beats Sunbringer (464.9 to 449.1), an
escape hatch tied to the new open SCORE-165 (calibration sets every archetype's ceiling equal). Rankings
TEST 103 now leaves the two double-armorer teams unordered (single still beats both); new TEST 116 pins the
fire-boss ladders (Pompey, Kusarikku, Knot, Blasphemer).

**Claret pinned Excellent on electric-weak bosses**, 2026-11-22. New rankings TEST 115: her best team rates
Excellent on UCC, Typhon, The Defiler, the Sweeper and Kusarikku (362.3 to 409.6, all with Robin). On the
released roster alone she is Great on UCC, The Defiler and the Sweeper. An armorer-vs-attack anchor [CAL-04].

**One-way calibration pooling**, 2026-11-22 [CAL-04] (owner). Armorer keeps attack's calibration factor,
but armorer teams no longer count toward attack's anchor, so armorer retunes stop moving every attack
score. Attack anchor 534.5 -> 518 (factor 0.748 -> 0.772), undoing the ~3% attack cost of the Maim
re-size; anomaly and rupture unchanged. Armorer's own top teams now calibrate about 1.8% above target
(about 1.3% below before). No raw score moved; every suite passes; certification passes.

**Maim priced as burst: `MAIM_BASE` 8 -> 24**, 2026-11-22 [ARM-07]. Maim is fired at will, so it is burst,
not a disorder-sized reaction. 7,431 rows up, all Claret or Sunbringer teams, 0 exceptions. Defiler
Roxy/Claret/Robin 354.4, Excellent. Armorer is pooled into the attack calibration anchor, so the attack
factor moved 0.772 -> 0.748 (about -3% calibrated on every attack line; owner accepted). A stun-window
scaling was tried first and rejected: it reordered Claret's stunners (rankings TEST 71). Mechanics
TEST 54 updated; the UCC Pyrois adjudication no longer mentions Claret, who now leads him there.

**Ranking tests re-specified (owner)**, 2026-11-22. TEST 83 (Sunna vs Astra) now reads each carry's real
best team per boss: attack carries' best Good+ teams pick Sunna over Astra (64%); anomaly compares the
best Sunna shape (Aria with Sunna, or Nangong/<carry>/Sunna) with the best Astra team, the carry the
primary in both (58%). TEST 88 asserts Trigger/SAnby/Seed rates at least OK on UCC (the old raw 310 is
about 239 calibrated). TEST 95 passes when Roxy leads Norma or shares a band. New TEST 114 pins Full AoD
within a band of Yixuan on the Fiend. `getPrimaryCarry` is exported for TEST 83. `KNOWN_RED` is empty.

**Rupture no-fuss credit (stopgap)**, 2026-11-22 [COMP-05]. A rupture carry with a fit stunner and support
earns 18 (T1 and above), x5 on rupture-shill bosses; one chain and self-fed gating needs are no fuss;
Yixuan excluded. 2,221 rows up, all with Starlight Billy, Yidhari or Banyue. Priest: Billy 337.5,
Banyue 321.0 (both Great), Yixuan 391.3. Rankings TEST 112 lets Billy pass Severian on Thrall (owner);
mechanics TEST 61 pins the credit; TEST 103 ranks Kusarikku's #1 calibrated, not raw, as every
cross-archetype check must. Revisit with SCORE-163.

**Full AoD trimmed: conjunctive bonus 45 -> 40**, 2026-11-22 [AOD-01]. Full AoD's three declarations
now pay 120 raw, not 135; only Nangong/Aria/Sunna moved (16 rows, all down). It sits about 4 under
Miyabi on the Butcher, Kafka/Remielle/Vivian passes it on Stagnant Aberrant, it stays within a band
of Yixuan on the Fiend and 30 clear on Discordant Solo. Rankings TEST 94 re-specified (owner): at
least 4 bands under the best Remielle team, within 2 of Miyabi, at least 4 over Alice.

**Wind-vortex exemption**, 2026-11-22 [ELEM-02]. On a wind-weak boss an anomaly carry beside a wind
anomaly unit (Velina) is neutral, not off-element. 337 rows up, every one a Velina team on a wind-weak
boss, 0 exceptions. Girtablullu's top three are Excellent again (377.5 / 376.6 / 372.0). Mechanics
TEST 57 gains parts (g)-(i). Calibration re-certified.

**Element is one factor per team**, 2026-11-19 [ELEM-01] [LEN-05] [WEAK-01] (SCORE-162). Three
separately sized charges (per-unit L3 bonus, flat 45/30 penalty, L4 x1.15/x0.85/x1.3) become one
proportional factor on everything but L3: carry +-0.12, a native sub-DPS +-half, a pseudo-DPS or
lumen-borrowed element a quarter, sub-DPS capped at half; stunners not counted. Plain ice on frost
is a full match; frost on frost keeps a flat L3 premium (80). The titled off-element discount is
gone; lenient mode never charges for element. No row moved on Stagnant Aberrant or the neutral boss.
Mechanics TESTs 41 and 57 rewritten; rankings 83, 88 and 95 are KNOWN_RED (owner-parked).
Calibration re-certified.

**No cut for a second on-element DPS**, 2026-11-19 [ARCH-02] (owner, top-teams review). The L3
on-element bonus no longer drops to 0.6 for each on-element DPS after the first on two-weakness
bosses: an anomaly holdover that hit every archetype and depended on team order. 6,198 rows up,
all on two-weakness bosses, 0 exceptions. Seed/Cissia now pays Seed 28. Mechanics TEST 57 pins
the carry and sub-DPS rates in both orders, Seed/Cissia included; rankings TEST 82 merges its
last two rungs (owner). Calibration re-certified.

**Boss data: Blasphemer is not anti-rupture; Defiler favours Seed**, 2026-11-19 (owner, top-teams review).
Blasphemer `anti` is now empty, so rupture teams are viable there (Banyue's best is #11, Great); 1,485
Blasphemer rows changed, none elsewhere, including lifted defense-debuff diametric suppression.
Defiler `favored` is `["Seed"]` (Seed's release boss): 145 Defiler rows with Seed rise 4–22 in L3,
0 exceptions; Seed/Cissia now outranks off-element Yixuan there. Every suite passes; calibration
re-certified (only the rupture anchor moved, 498.5 to 501.2).

**Exact allocation search (SCORE-159)**, 2026-11-19 [BUCK-04]. The top-20 team cut is replaced by an
exact search for the best 100 allocations over every team; the pinned-solve widening is gone
[BUCK-02]. Bucketing TEST 10 pins it. TEST 4's Lycaon part passes on its original roster; its "why" now
names the real picks. Every suite passes; no issue is open.

**Sigrid: chains 2 and a wind kit switch**, 2026-11-19 [SCAL-08]. Players: her `scaling.chains` is 2,
and Roxy is her best stunner, just ahead of Norma. The wind credit is now a flat switch (40) when any
wind source is present, replacing 60 × supply. Rankings TEST 112 allows Sigrid within two bands of
Severian on Thrall (owner); TEST 113 ties Norma and Roxy on Marionettes.

**Bucketing TEST 9 replaced**, 2026-11-18. The Astra/Trigger case was not a valid contention:
beside YSG/Sunna on Nightmare, Trigger sits 3.4 bands under Astra. It is now Ju Fufu between YSG
(Nightmare) and a Yixuan with no good rupture stunner (Priest): she goes to Yixuan, and YSG
backfills with Astra (owner).

**Rankings TEST 94 re-specified; every `KNOWN_RED` map is empty**, 2026-11-18. AoD is now compared
with the best Remielle, Miyabi-without-Remielle and Alice-without-either teams on each real boss, in
rank bands on the median (−5 to −1, ±2, +5 or more; owner). Its old fixed references were 3.3's
premier teams. `rungViolations` takes an explicit team builder at every call.

**Thrall carry ladder and Sigrid's partner ladders pinned; Sigrid vs Severian element rule
documented**, 2026-11-18. Rankings TEST 112 pins YSG > Severian ≈ Sigrid > Starlight Billy > Yidhari
≥ Nekomata on Thrall, with Hugo and Ellen at least OK. TEST 113 pins Sigrid's stunner ladder (beside
Sunna) and support ladder (beside Lycaon, a neutral stunner) on Revenant, Thrall and Marionettes.
[archetypes/attack.md](archetypes/attack.md) records the element rule and the expected Miasmic Fiend
exception.

**Content debuffs are mitigable anti-shills**, 2026-11-18 [WEAK-04]. On top of the shortfall charges,
every team led by the targeted archetype pays 0.4 of the full debuff cost: anomaly on Revenant's
buildup debuff, attack and rupture on Horizon's crit-damage debuff (armorers exempt). On Revenant
Yidhari is now above Miyabi, who stays Excellent; rankings TEST 100 gains parts (e) and (f) for the
Revenant ladder (Sigrid ≈ Severian above every Miyabi line; Yidhari ≥ Miyabi).

**Frost-variant premium refitted to 3 (SCORE-160)**, 2026-11-18 [WEAK-01]. Miyabi/Astra/Yuzuha on
Sacrifice Bringer rates Good again (293.9 calibrated); rankings TEST 96 passes and rankings exits 0
with only its known red, TEST 94.

**Stunner sub-DPS own output; greedy ultimate-scalers favour free ultimates (SCORE-157, SCORE-158)**,
2026-11-18. Norma and Roxy earn 16 × their burst weight for their own damage [COMP-04], which lets Roxy
beat Ju Fufu beside Severian. Yixuan (and in principle Miyabi), who scale on ultimates and are greedy,
get 2× a free ultimate [ULT-03], keeping Dialyn and Ju Fufu atop her ladder. Rankings TEST 111 (the
SCORE-158 acceptance) passes; TESTs 61, 108, 109, 110 re-pinned on the owner's rulings.

**Roxy's wind switches on Sigrid; the buildup debuff stops cutting kit procs**, 2026-11-18. Sigrid's
`anomaly:wind: 1` is paid at 60 instead of 4 [SCAL-08], the owner's counterweight to Norma's chains;
Sigrid now meets every SCORE-158 criterion. A boss buildup debuff no longer cuts
`utility["anomaly:*"]` surpluses [WEAK-03]: Roxy's wind runs off her Impact/ER/DEF and Alice's are
polarity procs, neither touched by anomaly buildup (owner). Closes ENG-012.

**Ju Fufu's chain buff scales with chain centrality (SCORE-158)**, 2026-11-18 [BUFF-18]. A percentage
chain buff is worth more to a carry that throws more chains, so it is multiplied by 0.7 / 0.8 / 0.9 / 1.0
by `scaling.chains`. Ju Fufu is now best on 0 of Severian's 9 acceptance bosses (was most).
Mechanics TEST 27 now pins magnitude × centrality. Rankings TEST 111 pins the acceptance criteria
(red on criterion 2, Roxy, until that lands).

**Rank band widened to 0.02 / 5**, 2026-11-18 [BUCK-01]. Norma and Dialyn beside Starlight Billy on
Thrall are a sidegrade 7.1 apart, so the band now covers them (rankings TEST 61 passes).
Allocations are unchanged; only rank labels coarsen. Rankings TEST 95 pins Scorched Horizon as
an annotated edge case (the crit-damage debuff leaves Norma/Severian/Sunna below the Astra lines).
The dormant `scaling.ablooms` need key was removed [SCAL-01].

**Chain and ultimate magnitudes from game data closed (SCORE-161)**, 2026-11-17. The burst re-tag,
rung tables and Sigrid's strong ultimate are in; see [burst weights](data-model/burst-weights.md).
Rankings TEST 59 re-pinned: beside Sigrid on Marionettes, Norma > Dialyn > Lighter, Lycaon > Koleda.

**Ether veils gate Ye Shunguang**, 2026-11-17 [TWM-04]. A rare gating need (`veils`,
`interrupt-resistance`) is a threshold: falling short multiplies cohesion in both views by
0.93 + 0.07 × supply ÷ need, so a veil-less YSG team loses up to 7% and Lucia's 1 of 2 half that.
Rankings TEST 4 passes (YSG/Zhao/Astra now pinned above Trigger/YSG/Sunna); bucketing TEST 9 added
(Trigger backfills Astra beside YSG so Lighter/Evelyn can have her; red, see STATUS).

**Free chains priced like free ultimates (SCORE-156)**, 2026-11-17. `CHAINS_PROVISION` 0.4 → 3.0:
two free chains (Norma, Astra) were worth ~1 against Ju Fufu's 30% chain buff at 17.5–25. Norma now
leads Ju Fufu beside rupture carries (rankings TESTs 14, 109, 110 re-pinned; owner ruling). Free
chains are paid to the primary DPS only, never again to a sub-DPS, which had double-provisioned Astra's
and Norma's chains. Ju Fufu's
chain buff is priced at her real 30% on a new rung; Koleda moved to the 35% rung [BUFF-03] (SCORE-158).

**Abloom need at 4 per point; Aria and Phoenix AP; Severian's wind buff tuned**, 2026-11-17. The
abloom need pays 4 per point instead of 7 [SCAL-06]. Aria's `stats.ap` 3.75 → 4.5 and Phoenix's
2.5 → 3 hold Phoenix > Aria > Promeia beside Velina/Remielle (rankings TEST 90). Severian's
self-only wind buff is weight 6, above its +30%, so Roxy beats Norma beside him on wind-weak bosses
(TEST 95). The extra reaches only Severian teams with Roxy or Velina. Rankings TEST 93 makes
Promeia and Alice (beside Vivian/Remielle) an unordered one-band rung; TEST 101 deferred.

**Burst re-tag applied; Promeia's abloom need; stunless chain-buff cut**, 2026-11-17. Chain,
ultimate and enhanced tags now follow [burst weights](data-model/burst-weights.md): 43 unit steps,
each with 0 prediction exceptions. Promeia's `scaling.abloom` is fed by every abloom applier
[SCAL-06]. A stunless carry keeps 0.7 of a chain-damage buff [BUFF-17]. A chain need's rate scales with its weight [SCAL-07]. Rankings TESTs 61, 93 and 101 re-pinned by
the owner (101 carves out Hugo/Roxy on Scorched Horizon); bucketing TEST 8 added. TESTs 90 and 95
await decisions.

**A weak ultimate earns 0.4 of a free ultimate; ultimate and enhanced rungs run to 4**, 2026-11-17
[ULT-02] [BURST-01]. A weak ultimate used to earn zero from a free ultimate, and so sat about 13
points below baseline beside Dialyn. The 4th rungs are placeholders until the burst re-tag
([burst weights](data-model/burst-weights.md)) is measured. Rankings TEST 73 re-pinned (margin 30 → 15); TEST 59 held until the re-tag.

**3.4 tier moves and Revenant as the attack-shill boss**, 2026-11-16. Miyabi, Nangong and Yuzuha
move to T0.5 (Velina/Remielle triple anomaly boxes them out), Sigrid to T0, Komano to T2.5, and
Robin debuts at T0 (an armorer auto-include), with 3.4 tier notes and holds. The titled off-shill
bonus is now paid only to a titled T0 [ARCH-05]. Infernal Revenant gains `shill: "attack"` and `favored: ["Sigrid",
"Severian"]`, its season-3 role. Exposed two issues: SCORE-159 (bucketing top-20 cut) and
SCORE-160 (Miyabi/Astra/Yuzuha rates OK on Bringer).

**A titled carry is paid its title once**, 2026-11-16 [PIPE-06]. The +15 title bonus was paid in
both the L2 tier block and the DPS rank block. Removing the second fixes Miyabi/Remielle/Vivian
topping Stagnant Aberrant (rankings TEST 90). Titled carries (Miyabi, Ye Shunguang, Yixuan,
Sunbringer) drop 15 raw; after calibration only Miyabi loses ranks (Aberrant, Marionettes).

**Deadly Assault allocations are ordered by total calibrated score (SCORE-153)**, 2026-11-04
[BUCK-03]. The rank-band minimax (`maxRank * 100 + rankSum`) predates calibration and often put
an allocation first that was well below the best total: 30 of 41 Ye Shunguang/Cissia rosters
sent Sunna to the wrong carry. Rank priority now breaks only exact ties. The test harness now
runs the page's pipeline: calibrated scores and the default flex unit (Nicole).

**Bucketing suite tests only allocation; Remielle and Sunna contention pinned**, 2026-11-04
(SCORE-151, SCORE-152). Pin, plan-module and share-link tests moved to a new `test-plan.mjs`,
which joins the verification loop (now six suites). Bucketing is renumbered: contended units
Dialyn (1), Remielle (2: Promeia/Velina over Miyabi/Vivian), Sunna (3: Ye Shunguang against
Nangong/Miyabi), Velina/Remielle across Promeia, Phoenix and Aria (4), then solver rules (5-7).

**`?preview=true` works on every roster page**, 2026-10-29. One module, `lib/common/preview.js`:
unreleased units and bosses are selectable and scored with `calibration.preview.json`, Share is
hidden, and storage is read-only. Display only. See [preview mode](ux/pages.md#preview-mode).

**Roxy/Sunbringer/Robin is Sunbringer's best team (SCORE-148)**, 2026-10-29 [ARM-04] [ARM-05]
[ARM-06]. A second armorer beside Sunbringer was paid as a full carry and collected a second Maim.
It now takes teammates' pay at the sub-DPS share and adds no Maim, and two armorers + support with
no stunner is a no-stunner tier (0.85). Rejected: weighting stunners above armorers as Gash
builders (owner: definitively incorrect).

**Phoenix stops reading High beside Burnice/Velina/Remielle**, 2026-10-29 [GAP-07] [GAP-08]
[GAP-09]. Owned units with a conditional sub-DPS role are judged against legal teams, so Burnice
beside Velina covers fire anomaly. The titled-T0 Depth bypass lifts only titled units. A promoted
carry covers only candidates whose assist is no better than its own, so evasive Grace no longer
stands in for defensive anomaly carries. Pull engine only.

**The partner ladder is data (PULL-009)**, 2026-10-29 [CODEP-04] [CODEP-05] [PULL-01] [PRED-04].
`scaling.codependent` is one 0–3 pull ceiling (`0` never recommends), or a `{ cases }` spec taking
the best legal team's level. Remielle's hand-coded ladder became her spec, with parity checked on
every roster subset. Phoenix moved to the owner's 3/2/1/0 table. SAnby drops a rank with no
aftershock dealer. No score moved.

**Limited units sit out the defensive-assist rotation (SCORE-147)**, 2026-10-29 [DEFA-01]. A
`rotations: "limited"` unit was subtracted from the requirement *and* counted. The requirement is
now `min(R, rotation)` and only defensive units in the rotation count, so Remielle teams fail
Typhon and Astra teams on 2-assist bosses need both partners defensive.

**Tier moves and tier notes**, 2026-10-25 [PULL-06]. Owner tier changes: Norma 0, Trigger 1,
Nicole 0.5, Seed and Cissia 1. Each banner T0 now gets its own pull entry. The Tier List page gains
`data/tier-notes.json`: per-agent notes, band definitions, ↑/↓/NEW badges and Recent Changes. See
[tier notes](issues/resolved/tier-notes.md).

**Hugo stops outranking Sigrid**, 2026-10-22 [COMP-02] [BUFF-11] [WEAK-02]. Owner: among ice DPS
Hugo beats only Ellen. Three over-credits fixed. Recovery counted totalize twice. Koleda's chain
buff paid sub-DPS Norma as a carry. Revenant's crit weakness paid a second stunner in full (now 15%).

**Infernal Revenant gets its mechanics**, 2026-10-22 [WEAK-02] [WEAK-03]. Two generic boss
mechanics. `weak: ["cd"]` pays each damage dealer by its crit-damage exposure. `debuffs.buildup`
charges native anomaly carries their shortfall and cuts `utility["anomaly:*"]` surpluses. The native tag
is required so Nangong pays nothing (owner ruling). Alice's polarity surplus is knowingly cut too
(deferred).

**A plain attacker doing the conventional job is credited by tier**, 2026-10-21 [COMP-01].
Severian ranked below Evelyn because L4 paid a carry only for feeding declared needs, and he
declares none. An attacker + stunner + support team now pays the attacker by tier
(`MULT.CONVENTIONAL_FIT`). The conditions: no teammate avoids the carry, no declared `scaling`, no team-scoped
conditional damage, no totalize, and no `join` that mandates a second carry.

**Phoenix's and Jane's anomaly crit stops posing as proc damage**, 2026-10-21 [BUFF-10]
[LUM-02]. Now `buffs["anomaly-crit"]` / `["anomaly-crit:physical"]`. These land only on covered
anomaly damage (including Remielle's luminize on a covered morph), are cut by proc persistence on
disorders, and are charged when they land on nobody. Jane drops to T1.5. Owner re-ruled the Vivian
ladder to Yanagi > Aria > Jane.

**Phoenix's codependency reaches the pull engine**, 2026-10-18 [CODEP-03]. `scaling.codependent`
may be a `{ cases }` spec resolved against the best legal team. Pull engine only.

**An idle pseudo-role is a cohesion ceiling, not a discount; archetype declarations take element
qualifiers**, 2026-10-15 [TWM-03] [ARCH-06]. `Nangong/Pyrois/Sunna` lost 35% cohesion because
Nangong's buildup buff missed. A non-DPS unit with an idle DPS pseudo-role is now capped at 0.85,
and only when the carry is neutral for it. Declarations accept qualifiers (`rupture:!ice`,
`anomaly:ice:!frost`), and Soukaku avoids `rupture:!ice`. `--debug` prints every cohesion term.

**A team with no on-field carry is not CONVENTIONAL**, 2026-10-13 [PIPE-04].
`Nangong/Vivian/Sunna` read as conventional with off-field Vivian as its carry. Such teams now
drop to ×0.85. A totalize ≥ 2 carry (Hugo) counts as an off-field primary.

**Roxy and Norma count as sub-DPS; Grace no longer holds the anomaly sub-DPS slot shut**,
2026-10-12 [GAP-05] [GAP-06]. Pull engine only.

**Rankings TEST 94 asserts the median AoD gap**, 2026-10-12. One home-turf boss (Miyabi on
Bringer) could drag the mean past the floor. The median can't be moved that way. Test only.

**Recommendations tests renumbered 1–51**, 2026-10-12. The numbers had gaps. Older commits
cite the numbers of their day.

**Pull engine: a priority budget**, 2026-10-12 [PULL-08]. Entries are ranked greedily the way a
player picks pulls, and at most 2 keep High and 4 keep Medium, so a needy roster isn't a wall of
High. `absoluteVerdicts` keeps per-unit verdicts for the owner's rulings.

**Pull engine: banner T0s, join-aware coverage, the narrow-roster rating**, 2026-10-11
[PULL-01] [PULL-05] [PULL-06] [PULL-07] [GAP-02] [GAP-03] [GAP-04]. A banner T0 is High unless
codependency or a missing team says otherwise. One verdict per candidate feeds cards and tiles.
Who plays together is decided by legal teams. Remielle no longer holds the anomaly sub-DPS slot.
Support and stun are rated per team type ("Narrow: Anomaly").

**Variant weaknesses wired through every layer**, 2026-10-08 [WEAK-01]. L4, the L3 stunner and
defense bonuses, and the L2 reaction exemption still matched weaknesses by exact name, so Miyabi was
charged off-element on Bringer. Owner ruling: full variant match ×1.30, plain ×1.15, none ×0.85,
with a ×2.25 variant premium on the L3 DPS bonus.

**UX, 2026-10-08.** A grouped header menu (**More** dropdown). [Favorite teams](ux/favorites.md):
a ☆ on every team card, a Favorites page and a share link. Agent Teams offers unowned agents. A
[custom Deadly Assault plan](bucketing/deadly-assault.md#custom-plans-pins) with pins, fixed teams,
a `plan=` link, the shared `agent-picker.js` and an **Abysmal** band. No engine change.

**Lenient mode no longer disqualifies where the game does not**, 2026-10-08 [LEN-01..04]. Four
strict disqualifications become lenient-only costs. A lenient result is never labelled better than
**OK**. Strict scoring is unchanged. See [lenient mode](engine/element-resistance.md#lenient-mode).
