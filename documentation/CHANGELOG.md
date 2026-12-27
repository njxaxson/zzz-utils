# Changelog

What shipped, newest first. For the current state see [STATUS.md](STATUS.md). Rules (30-day
window, entry size): CLAUDE.md "Writing documentation". Older history: `git log`.

**Off-element anomaly carries pay more on anomaly bosses**, 2026-12-27 (SCORE-179). Alice leads Miyabi beside
Nangong/Yuzuha on Fiend [SHILL-03].

**Phoenix's anomaly crit reaches less on disorder teams; supports count half**, 2026-12-27 (SCORE-185).
Phoenix/Velina/Yuzuha leads Phoenix/Remielle/Vivian outside ether-weak and abloom-weak bosses [COH-05].

**Aftershock buffs priced below Dialyn's free ultimate**, 2026-12-27 (SCORE-184). SAnby/Orphie teams drop;
`aftershock` has its own rate [BUFF-06].

**Tests split into suites; release check added**, 2026-12-23.

* Ranking and mechanics tests live in `tests/` with per-suite IDs (`-RP03`, `--suite`); the cohesion file is now ranking tests.
* `node release-check.mjs` checks data drift and calibration freshness before a release ([verification loop](tooling/verification-loop.md)).

**Pseudorupture: Hunter bars attack and armorer by defense; Trigger shreds 2.5**, 2026-12-17.

* A −1.5 archetype is barred below 44% defense bypass, then ramps from −1 to neutral at 66%; spent shred and PEN earn no L4 [SHILL-06].
* `stats.pen` is PEN ratio (baselines 0) and `stats.shred` is new: Sunbringer, Ye Shunguang, Yanagi, Claret, Rina.

**Pull Recommendations review**, 2026-12-16 (PULL-016 to 027).

* No loss-pool, starter or T2-or-below pulls [PULL-09]; one `serves` rule, bridge gated by tier and intent [PULL-07]; faction joins fire [TEAM-01].
* Cards are gaps with ladders [PULL-11] [PULL-13]; support coverage per archetype [PULL-14]; stunless carries get named stunners [PULL-15]; no-carry stunner card last [GAP-11].

**Tier list ladders**, 2026-12-13 ([ladders](ux/ladders.md)). Notes show the ladders behind a tier.

**Synergy claims need a join chain; stunner coverage weighs tier**, 2026-12-10 (PULL-015). Only a
stunner joining on anomaly pairs with an anomaly carry; Nangong pairs with nothing else [PULL-07].

**FLEX compatibility per agent**, 2026-12-08 ([roster FLEX](ux/roster-flex.md)). `units.json`
`flex` 0–3 decides who can be FLEX, who warns, and who starts FLEX; UI only.

**Deadly Assault boss icons: weak to, resists, favors**, 2026-12-03.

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
