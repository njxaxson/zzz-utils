# Changelog

What shipped, newest first. For the current state see [STATUS.md](STATUS.md). Rules (30-day
window, entry size): CLAUDE.md "Writing documentation". Older history: `git log`.

**Tier list ladders**, 2026-12-13 ([ladders](ux/ladders.md)). Notes show the ladders behind a tier.

**Synergy claims need a join chain; stunner coverage weighs tier**, 2026-12-10 (PULL-015). Only a
stunner joining on anomaly pairs with an anomaly carry; Nangong pairs with nothing else [PULL-07].

**FLEX compatibility per agent**, 2026-12-08 ([roster FLEX](ux/roster-flex.md)). `units.json`
`flex` 0–3 decides who can be FLEX, who warns, and who starts FLEX; UI only.

**Deadly Assault boss icons: weak to, resists, favors**, 2026-12-03 ([spec](issues/resolved/FEATURE-da-boss-mechanics.md)).

**Komano Good on Wandering Hunter and Pompey**, 2026-12-03 (SCORE-180). The rupture no-fuss
credit tapers gently below T1 instead of stopping at T1.5 [COMP-05].

**Corruptive-barrier bosses rate attack and rupture −1 and debuff crit damage**, 2026-12-02. Sweeper,
Girtablullu, Aberrant, Kusarikku, Blasphemer and Newborn Chain carry `debuffs.cd: 1`.

**Trigger/Seed/Cissia Great on Typhon; Evelyn dominant**, 2026-12-02 (SCORE-178).

* Trigger gains stand-in `buffs.dmg` and `damage.basic` [BUFF-19]; Seed declares `scaling.attacker`, fed only by a non-dominant attack teammate [SCAL-10].
* Evelyn is `scaling.dominant` [SCAL-09]. Seed + Cissia is Great or better on every electric-weak boss.

**Robin's aftershock corrected; Nightmare rates attack +1 only**, 2026-11-30 (SCORE-175). Robin's
low attack stat caps her aftershock.

**AoD trimmed; rupture no-fuss credit raised; Kafka's implied disorder need**, 2026-11-29 (SCORE-168, SCORE-172, SCORE-173).

* AoD synergy per member cut [AOD-01]; favored units on one team earn diminishing credit [SHILL-05]. Rupture no-fuss credit and target raised [COMP-05] [CAL-05].
* Kafka's own disorder buff implies a disorder need [DISO-02]. Off-element waiver, −1 rating and Excellent cutoff re-fit [SHILL-02] [SHILL-03] [CAL-06].

**Recovery stacking; tier shift; Blasphemer escape hatch retired**, 2026-11-26 (SCORE-169, SCORE-171, SCORE-174).

* Chains and greed are rival reasons for one recovery window; only the stronger counts [SCAL-03]. A wind-state boss rates a non-vortexing anomaly carry −1 [SHILL-04].
* `mechanics.tiershift` sets the scoring tier [PIPE-09]: Phoenix and Severian T0, Banyue T0.5. Revenant rates armorer −1; Blasphemer's `shillIntensity` is gone.

**Shill ratings scored; per-archetype calibration targets; element re-fit**, 2026-11-25 (SCORE-163, SCORE-165, SCORE-170).

* `mechanics.shill` is a −2…+2 rating object priced by one factor [SHILL-01] [SHILL-02]; on-archetype beats on-weakness [ELEM-01] [SHILL-03]; per-archetype calibration targets [CAL-05].
* `scaling.dominant` clash [SCAL-09]; L2 tier credit per role [PIPE-07] [PIPE-08]. New [boss walk guide](tooling/boss-walk.md) [WALK-01].

**3.4 first half live; Maim priced as burst; one-way calibration pooling**, 2026-11-22.

* Sunbringer and Robin available; Sunbringer gains scar and greed [BURST-02]; Maim is burst [ARM-07]; armorer keeps attack's factor without feeding its anchor [CAL-04].
* Rupture no-fuss credit [COMP-05]; AoD conjunctive bonus trimmed [AOD-01]; wind-vortex exemption [ELEM-02].

**Element is one factor per team; exact allocation search**, 2026-11-19 (SCORE-159, SCORE-162).

* One proportional element factor replaces three charges [ELEM-01] [LEN-05] [WEAK-01]; no cut for a second on-element DPS [ARCH-02].
* Exact best-100 allocation search [BUCK-04]. Sigrid's chains need is 2 and her wind credit a flat switch [SCAL-08]; Defiler favours Seed.

**Stunner own output; Ju Fufu's chain centrality; rank band widened**, 2026-11-18 (SCORE-157, SCORE-158, SCORE-160).

* Norma and Roxy earn credit for their own damage [COMP-04]; greedy ultimate-scalers favour free ultimates [ULT-03]; chain buffs scale with chain centrality [BUFF-18].
* Rank band widened [BUCK-01]; a buildup debuff no longer cuts kit procs [WEAK-03]; frost premium re-fit [WEAK-01].

**Burst re-tag; free chains priced like free ultimates; veils gate YSG**, 2026-11-17 (SCORE-156, SCORE-161).

* Chain/ultimate/enhanced tags follow [burst weights](data-model/burst-weights.md) [BURST-01]; free chains go to the primary DPS only [BUFF-03]; weak ultimates earn part of a free ultimate [ULT-02].
* Rare gating needs are thresholds [TWM-04]; abloom need re-priced [SCAL-06]; [BUFF-17].

**3.4 tier moves; Revenant is the attack-shill boss; title paid once**, 2026-11-16 [ARCH-05] [PIPE-06].
