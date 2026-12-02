# Tag registry

Production code carries short references instead of essays. `[COH-04]` in a source file means
"the reasoning is in the cohesion doc, under the heading `[COH-04]`."

This file is the flat index of every tag. It exists so two greps answer the two questions that
go stale:

```bash
# every tag used anywhere in the repo
grep -roh '\[[A-Z]\{3,5\}-[0-9]\{2\}\]' documentation/ app/public/lib lib ./*.js ./*.mjs | sort -u

# every tag this registry claims exists
grep -o '^| `\[[A-Z]*-[0-9]*\]`' documentation/reference/TAGS.md
```

A tag in the first list but not the second is an orphaned reference. A tag in the second but not
the first is a note nobody points at any more — delete the note, leave the number retired.

## Rules

* Format is `[PREFIX-NN]`. Two digits, zero-padded.
* Numbers are allocated in order within a prefix and **never reused**, even after a note is
  deleted. A retired number costs nothing; a recycled one silently points old commits at the
  wrong note.
* The note lives at the bottom of the prefix's owning file, under `## Code notes`, as
  `### [PREFIX-NN] Short title`.
* One line of plain English in the code, then the tag:
  ```javascript
  // Lycaon is exempt from the stunless carve-out. [COH-04]
  ```
* If the code comment needs more than that one line to make sense at the call site, the comment
  is wrong, not too short — say what the code *does* in that line and let the tag carry why.

## What earns a tag

A tag is for reasoning that a maintainer needs *occasionally* and that would otherwise be
deleted by someone who thought it was noise.

| Stays in the code, untagged | Becomes a tag |
|----|----|
| What a non-obvious line does, in one line | Anything narrating a past state of the code |
| A magic number's units or range | Anything arguing against a change ("do not rename it back") |
| A `TODO` naming a real, current gap | Anything with dates, test numbers, or defect history |
| The file header — one sentence | Anything over about four lines |

The test: if it explains **the code**, it stays and gets shorter. If it explains **why the code
isn't something else**, it becomes a tag.

## Prefixes

| Prefix | Owning file |
|----|----|
| `FUND` | `../concepts/elements-and-roles.md` |
| `ANOM` | `../concepts/anomaly-reactions.md` |
| `DISO` | `../concepts/disorder-supply.md` |
| `LUM` | `../concepts/lumen.md` |
| `ARM` | `../concepts/armorer-laceration-gash-maim.md` |
| `CTR` | `../concepts/counter-assist.md` |
| `DEFA` | `../concepts/defensive-assists.md` |
| `ARCH` | `../archetypes/README.md` |
| `DATA` | `../data-model/mechanics-overview.md` |
| `CLS` | `../data-model/mechanics-overview.md` |
| `PRED` | `../data-model/predicates.md` |
| `SCAL` | `../data-model/scaling.md` |
| `BUFF` | `../data-model/buffs-and-debuffs.md` |
| `BOSS` | `../data-model/boss-object.md` |
| `WEAK` | `../data-model/boss-object.md` |
| `SHILL` | `../data-model/boss-object.md` |
| `ELEM` | `../engine/element-resistance.md` |
| `LEN` | `../engine/element-resistance.md` |
| `PIPE` | `../engine/layers.md` |
| `CTX` | `../engine/unit-context.md` |
| `FIELD` | `../data-model/pseudorole.md` |
| `COMP` | `../engine/l4-components.md` |
| `ULT` | `../engine/ultimates-two-channel.md` |
| `COH` | `../engine/cohesion.md` |
| `TWM` | `../engine/teamwork-multiplier.md` |
| `DIAM` | `../engine/diametric-synergy.md` |
| `CAL` | `../engine/calibration.md` |
| `READ` | `../engine/reading-scores.md` |
| `PULL` | `../recommendations/pull-engine.md`, or `../recommendations/partner-ladder.md` for ladder-specific notes and `../recommendations/mechanics-fit-score.md` for fit-score ones |
| `GAP` | `../recommendations/coverage-and-gaps.md` |
| `CODEP` | `../recommendations/codependency-gating.md` |
| `BUCK` | `../bucketing/deadly-assault.md` |
| `TEST` | `../tooling/verification-loop.md` |
| `WALK` | `../tooling/boss-walk.md` |

## Registry

Populated during the comment pass. One row per tag, newest last within a prefix.

| Tag | File | Summary |
|----|----|----|
| `[FUND-01]` | `../concepts/elements-and-roles.md` | `isDamageDealer` is narrower than `isDPS` — a subdps is a damage dealer even when tagged `stun` |
| `[LUM-01]` | `../concepts/lumen.md` | Lumen is exempt from the subdps "no reaction" cohesion charge |
| `[LUM-02]` | `../concepts/lumen.md` | No proc-damage buff reaches lumen, by any route (anomaly crit is the one exception, `[BUFF-10]`) |
| `[DISO-01]` | `../concepts/disorder-supply.md` | Do not net polarity provision against element-cycling supply |
| `[DISO-02]` | `../concepts/disorder-supply.md` | A carry's own disorder buff implies a disorder need: paid in L4, never a teamwork need |
| `[ARM-01]` | `../concepts/armorer-laceration-gash-maim.md` | Defense shred is a full-value armorer lever, not a `pen`-tier one |
| `[ARM-03]` | `../concepts/armorer-laceration-gash-maim.md` | A DEF buff is a primary lever in the damage-lever dependency |
| `[ARM-04]` | `../concepts/armorer-laceration-gash-maim.md` | The second armorer is paid like a sub-DPS |
| `[ARM-05]` | `../concepts/armorer-laceration-gash-maim.md` | One shared pool, one Maim |
| `[ARM-06]` | `../concepts/armorer-laceration-gash-maim.md` | Two armorers with no stunner are a no-stunner team |
| `[CTR-01]` | `../concepts/counter-assist.md` | `CONTROL_QUICKTIME` is 17, just above the rest of its family (formerly `[ARM-02]`, retired) |
| `[CTR-02]` | `../concepts/counter-assist.md` | Counter Assist is a role default plus an explicit `mechanics.counterAssist` override |
| `[DEFA-01]` | `../concepts/defensive-assists.md` | Limited units sit out one rotation; requirement is min(R, rotation), count is defensive units in it |
| `[DEFA-02]` | `../concepts/defensive-assists.md` | A `rotations: "selfish"` unit takes every assist; only its own assist type counts |
| `[ARCH-01]` | `../archetypes/README.md` | Stunless shill credit sizing |
| `[ARCH-02]` | `../archetypes/README.md` | Primary carry selection ignores pseudo-DPS; in the element factor a pseudo-DPS counts a quarter rate, never as the carry |
| `[ARCH-03]` | `../archetypes/README.md` | The monoshock calibration override |
| `[ARCH-04]` | `../archetypes/README.md` | Archetype fit calibration (`intended` = 0, `avoid` = -40); notes a stale comment contradiction |
| `[ARCH-05]` | `../archetypes/README.md` | **Retired 2026-11-25** — the titled off-shill bonus; superseded by [SHILL-02] |
| `[ARCH-06]` | `../data-model/declared-archetypes.md` | Archetype declarations can be narrowed by the carry's element or variant (`rupture:!ice`) |
| `[BUFF-01]` | `../data-model/buffs-and-debuffs.md` | Supplier buffs a damage type the consumer deals — not a need/provision channel |
| `[BUFF-02]` | `../data-model/buffs-and-debuffs.md` | Anomaly crit-damage efficiency is 30%, not 0% |
| `[BUFF-03]` | `../data-model/buffs-and-debuffs.md` | Chain damage buff priced on its own dial, not the provision rate, by percentage (1/2/3 → 1.0/1.25/1.5) |
| `[BUFF-04]` | `../data-model/buffs-and-debuffs.md` | `BUFF_IMPACT` is one table sourced from `MULT`, so L4 and cohesion cannot disagree |
| `[BUFF-05]` | `../data-model/buffs-and-debuffs.md` | The three senses of an anomaly buff, and the traps on the bare `anomaly` key |
| `[BUFF-06]` | `../data-model/buffs-and-debuffs.md` | A damage-type buff is rated by how central the type is to its kit |
| `[BUFF-07]` | `../data-model/buffs-and-debuffs.md` | Three anomaly buffs, three gates, all flat — "anomaly affinity" was an engine invention |
| `[BUFF-08]` | `../data-model/buffs-and-debuffs.md` | A proc-damage buff landing on its own owner counts at 15% |
| `[BUFF-09]` | `../data-model/buffs-and-debuffs.md` | A self-targeted buff (`target: "self"`) is split off on the context and priced like a teammate's — the Severian case |
| `[BUFF-10]` | `../data-model/buffs-and-debuffs.md` | Anomaly crit (Phoenix, Jane) lands on covered anomaly damage and luminize, is cut by disorders, and is not a proc-damage buff |
| `[BUFF-11]` | `../data-model/buffs-and-debuffs.md` | Koleda's chain buff reaches a sub-DPS stunner (Norma, Roxy) at the 0.6 sub-DPS share, not as a carry |
| `[BUFF-12]` | `../data-model/buffs-and-debuffs.md` | A wind (vortexes) or lumen (procs nothing) consumer cannot use a disorder buff; a polarity consumer still can |
| `[BUFF-13]` | `../data-model/buffs-and-debuffs.md` | `buffs.ultimates` is an ultimate-damage buff, priced by frequency (not size) and role share; never a provision |
| `[BUFF-16]` | `../data-model/buffs-and-debuffs.md` | Flat ATK priced as its own damage multiplier (`MULT.ATK_BUFF` 1.4) |
| `[BUFF-17]` | `../data-model/buffs-and-debuffs.md` | A stunless carry keeps 0.7 of a chain-damage buff: her teams rarely stun, and chains follow stuns |
| `[BUFF-18]` | `../data-model/buffs-and-debuffs.md` | A chain-damage buff scales with the carry's chain centrality: 0.7 / 0.8 / 0.9 / 1.0 by `scaling.chains` |
| `[BUFF-19]` | `../data-model/buffs-and-debuffs.md` | Trigger's stand-ins: `buffs.dmg: 3` for her stun multiplier outside stun, `damage.basic: 2.5` for her off-field damage |
| `[BUFF-15]` | `../data-model/buffs-and-debuffs.md` | A stun multiplier is priced by percentage (weight 2 = 30% stays 2), not linearly in weight |
| `[BUFF-14]` | `../data-model/buffs-and-debuffs.md` | A weight-1 damage tag is a third of a recipient for a matching damage-type buff, as L4 prices it |
| `[COH-01]` | `../engine/cohesion.md` | A unit PLAYING support is judged as one, even with a DPS tag (Remielle/Orphie/Cissia) |
| `[COH-02]` | `../engine/cohesion.md` | The element-buff menu, and why only Lighter can be moved by it |
| `[COH-03]` | `../engine/cohesion.md` | Delivery is priced at the square root of the L4 coefficient |
| `[COH-05]` | `../engine/cohesion.md` | A DPS supplier's buff: `scaling.buffs` 3 averages every teammate, below 3 takes the max over damage dealers |
| `[COMP-01]` | `../engine/l4-components.md` | A plain attacker with a fit stunner and support is credited by tier — the Severian case |
| `[COMP-02]` | `../engine/l4-components.md` | Totalize: recovery no longer double-counts it, and totalize-qty is fitted to 4.2 (Hugo below Sigrid, Good on his ice bosses) |
| `[COMP-03]` | `../engine/l4-components.md` | A declared quick-assist need is met once, by the best supplier, capped at the need |
| `[COMP-04]` | `../engine/l4-components.md` | A stunner sub-DPS (Norma, Roxy) is paid 16 × burst weight for her own damage |
| `[TWM-01]` | `../engine/teamwork-multiplier.md` | Why SAnby is not double-charged (the pseudo-role alignment discount it once covered is gone) |
| `[TWM-02]` | `../engine/teamwork-multiplier.md` | Two views of cohesion, so an unmet weight-2 need does not cost the boss matchup |
| `[TWM-03]` | `../engine/teamwork-multiplier.md` | An idle DPS pseudo-role caps cohesion on a neutral carry only; intended and avoided are exempt |
| `[TWM-04]` | `../engine/teamwork-multiplier.md` | A rare gating need (veils, interrupt resistance) is a threshold, charged as a factor on cohesion |
| `[ULT-01]` | `../engine/ultimates-two-channel.md` | Frequency is its own axis, and `chain:extra` is self-provision |
| `[ULT-02]` | `../engine/ultimates-two-channel.md` | A weak ultimate earns 0.4 of a free ultimate, not zero and not a penalty |
| `[ULT-03]` | `../engine/ultimates-two-channel.md` | A greedy ultimate-scaler (Yixuan, Miyabi) gets 2× a free ultimate |
| `[BURST-02]` | `../data-model/burst-weights.md` | `damage.scar` multiplies the whole burst (Sunbringer's ember scar returns ~40%) |
| `[BURST-01]` | `../data-model/burst-weights.md` | Ultimate and enhanced rungs run to 4; rung-4 values are placeholders until the re-tag is measured |
| `[SCAL-01]` | `../data-model/scaling.md` | Need keys are a separate namespace from damage keys; `vortex` is dormant |
| `[SCAL-02]` | `../data-model/scaling.md` | `needSeverity` is convex, and reads the coerced weight |
| `[SCAL-03]` | `../data-model/scaling.md` | Exploiting a longer stun window needs two gates |
| `[SCAL-04]` | `../data-model/scaling.md` | A need of 1 is an appetite, not a dependency, and is never charged |
| `[SCAL-05]` | `../data-model/scaling.md` | `scaling.maim` is paid per teammate armorer, never by the consumer |
| `[SCAL-06]` | `../data-model/scaling.md` | `scaling.abloom` is fed by every abloom applier on the team, the consumer included |
| `[SCAL-07]` | `../data-model/scaling.md` | A chain need's rate scales with its weight: 0.4 at 1, 0.7 at 2, 1.0 at 3 |
| `[SCAL-08]` | `../data-model/scaling.md` | Declared carve-out: Sigrid's wind-anomaly need is a flat kit switch (40) when any wind source is present; refit if another unit uses it |
| `[SCAL-09]` | `../data-model/scaling.md` | Two `scaling.dominant` carries clash: ×0.6 team factor, not a disqualification; one alone is inert |
| `[SCAL-10]` | `../data-model/scaling.md` | `scaling.attacker` (Seed) is fed only by a non-dominant attack teammate; keep it at weight 1 |
| `[CODEP-01]` | `../recommendations/codependency-gating.md` | The scorer reads `scaling.codependent` as a discount, not a gate |
| `[CLS-01]` | `../data-model/mechanics-overview.md` | `:` is a classifier, and `ultimate` is exempt because its keys are orthogonal axes |
| `[FIELD-01]` | `../data-model/pseudorole.md` | Conditional `onfield` needs a raw resolver, and `isSharedField` reads it too |
| `[WEAK-01]` | `../data-model/boss-object.md` | A boss weakness understands element variants: a plain element is a full plain match; a full variant match adds a flat L3 premium (80) |
| `[WEAK-02]` | `../data-model/boss-object.md` | The crit-damage weakness pays every damage dealer by an uncapped crit exposure; stunner, sub-DPS and self-CD rulings |
| `[WEAK-03]` | `../data-model/boss-object.md` | The buildup debuff excludes a unit's own buff, charges native anomaly carries only, and leaves kit-applied proc surpluses alone |
| `[WEAK-04]` | `../data-model/boss-object.md` | **Retired 2026-11-25** — the blanket anti-shill share; now a −1 rating priced by [SHILL-02] |
| `[SHILL-01]` | `../data-model/boss-object.md` | A boss rates each archetype and role from −2 to +2; `anti` and string `shill` are retired |
| `[SHILL-02]` | `../data-model/boss-object.md` | Ratings price the team through one proportional factor, archetype and role terms |
| `[SHILL-03]` | `../data-model/boss-object.md` | On its own +2 boss a carry pays 80% of its off-element penalty: on-archetype outweighs on-weakness |
| `[SHILL-05]` | `../data-model/boss-object.md` | Favored units on one team earn +22, +6, +2 in order |
| `[SHILL-04]` | `../data-model/boss-object.md` | On a wind-state boss an anomaly carry whose element can't vortex is rated −1, not the boss's rating |
| `[AP-01]` | `../data-model/stats.md` | Effective Proficiency is a property of the UNIT: base `ap` plus what its own `scaling.am` converts from its own `stats.am` |
| `[AP-02]` | `../data-model/stats.md` | Disorder damage reads proc damage; the disorder NEED deliberately does not |
| `[AP-03]` | `../data-model/stats.md` | Luminize and Refringe scale on Proficiency, never on raw proc damage |
| `[AP-04]` | `../data-model/stats.md` | Mastery is geometric, buildup buffs saturate, and the curve is anchored at the class baseline |
| `[VTX-01]` | `../concepts/anomaly-reactions.md` | The vortex tier is a pooled mean of the team's non-wind elements, not a max |
| `[VTX-02]` | `../concepts/anomaly-reactions.md` | The vortex-carry gate reads a carry's OWN element tier, never the pooled one |
| `[VTX-03]` | `../concepts/anomaly-reactions.md` | AP scales the vortex PAYOUT, never the stored tier |
| `[VTX-04]` | `../concepts/anomaly-reactions.md` | Tier values are compressed at the square root before payout, anchored at 2 |
| `[VTX-05]` | `../concepts/anomaly-reactions.md` | A vortex event has one damage number; the wind enabler is paid for events, not damage |
| `[ANOM-01]` | `../concepts/anomaly-reactions.md` | Abloom is damage AND a reaction; `ABLOOM_BONUS` is capped by the Miyabi ladder, not by principle |
| `[ANOM-02]` | `../concepts/anomaly-reactions.md` | Disorder-damage buffs scale the implicit disorder bonus, mirroring the vortex |
| `[CODEP-02]` | `../recommendations/codependency-gating.md` | `anomalyProcSupply` mirrors team-scorer's anomaly-quantity rule, not `buffs.buildup` |
| `[CODEP-03]` | `../recommendations/codependency-gating.md` | A declared partner requirement is read by the pull engine only |
| `[CODEP-04]` | `../recommendations/codependency-gating.md` | A codependent value is a priority ceiling |
| `[CODEP-05]` | `../recommendations/codependency-gating.md` | A damage-class buff needs a consumer |
| `[PULL-01]` | `../recommendations/partner-ladder.md` | The team card in `pull-engine.js`, and the hand-coded ladder it replaced |
| `[PRED-01]` | `../data-model/predicates.md` | `optional` — a conditional buff allowed not to fire, and why waiving the penalty alone is not enough |
| `[PRED-02]` | `../data-model/predicates.md` | `allOf`, `othersDisorder`, and two-pass role activation — the Soukaku backfill |
| `[PRED-03]` | `../data-model/predicates.md` | `hasRole`, the shared evaluator, and the no-team defaults |
| `[PRED-04]` | `../data-model/predicates.md` | `minRank` and `othersReact` |
| `[PRED-05]` | `../data-model/predicates.md` | Recipient-scoped `tag`: native class, never a pseudo-role |
| `[PULL-02]` | `../recommendations/pull-engine.md` | The codependency/ladder penalty is per unit, not per card |
| `[BUCK-01]` | `../bucketing/deadly-assault.md` | The rank band 0.02/5 is derived from Norma vs Dialyn beside Starlight Billy on Thrall |
| `[BUCK-02]` | `../bucketing/deadly-assault.md` | Superseded by [BUCK-04]: the pinned-solve widening was removed |
| `[BUCK-03]` | `../bucketing/deadly-assault.md` | Allocations are ordered by total calibrated score; rank priority only breaks exact ties |
| `[BUCK-04]` | `../bucketing/deadly-assault.md` | The search is exact: the best 100 allocations from every team on every list, no top-N cut |
| `[LEN-01]` | `../engine/element-resistance.md` | Lenient mode keeps a stunnerless team on a stun-shill boss, at a flat -8 |
| `[LEN-02]` | `../engine/element-resistance.md` | Lenient mode allows one missing reliable defensive assist |
| `[LEN-03]` | `../engine/element-resistance.md` | Lenient mode prices a resisted or anti-typed DPS at -40 instead of disqualifying it |
| `[LEN-04]` | `../engine/element-resistance.md` | A lenient result is labelled no better than OK, whatever it scores |
| `[LEN-05]` | `../engine/element-resistance.md` | Lenient mode never charges for element; only a weakness match moves the factor |
| `[ELEM-01]` | `../engine/element-resistance.md` | The element matchup is one proportional factor per team: carry +-k (k = 0.08 since 2026-11-25), sub-DPS a share, L3 not scaled |
| `[ELEM-02]` | `../engine/element-resistance.md` | On a wind-weak boss an anomaly carry beside wind anomaly is neutral, not off-element (vortexes) |
| `[PIPE-01]` | `../engine/layers.md` | The solo-carry bonus is sized against the mechanics it sits beside |
| `[PIPE-02]` | `../engine/layers.md` | The supportless structure factor is the whole judgement now the L4 cap is gone |
| `[PIPE-03]` | `../engine/layers.md` | A `join` that mandates a second carry — why it waives rather than grants |
| `[PIPE-04]` | `../engine/layers.md` | A team with no on-field carry has no primary and is not CONVENTIONAL; totalize ≥ 2 exempt |
| `[PIPE-05]` | `../engine/layers.md` | A stunner beside a stunless carry is its own structure (×0.959); replaces the L2 40% tier/rank cut |
| `[PIPE-06]` | `../engine/layers.md` | The title is paid once, in the L2 tier block, not again in the DPS rank block |
| `[PIPE-07]` | `../engine/layers.md` | L2 tier credit is a per-role table, strict and lenient, half-steps only |
| `[PIPE-08]` | `../engine/layers.md` | One function gives a DPS unit's tier, titled and rank credit shares |
| `[PIPE-09]` | `../engine/layers.md` | The engine scores a unit at `mechanics.tiershift` (capability), not its displayed tier |
| `[ARM-07]` | `../concepts/armorer-laceration-gash-maim.md` | Maim is a burst fired at will; `MAIM_BASE` 24 lifts Claret to Excellent on The Defiler; armorer pooling costs attack about 3% calibrated |
| `[COMP-05]` | `../engine/l4-components.md` | Rupture no-fuss credit, its own scale; one chain and self-fed gating needs are no fuss; x5 on rupture-shill bosses (stopgap, SCORE-163) |
| `[AOD-01]` | `../data-model/unit-object.md` | Angels of Delusion are declared, not modelled; `CONJUNCTIVE_SYNERGY_BONUS` re-derived 55 → 45 → 40 → 35 against them |
| `[PULL-03]` | `../recommendations/mechanics-fit-score.md` | The recovery debuff reads the scorer's burst model, not a MAX over `damage` values |
| `[PULL-04]` | `../recommendations/mechanics-fit-score.md` | A carry's self-targeted buff is credited to the teammate who switches it on |
| `[GAP-01]` | `../recommendations/coverage-and-gaps.md` | An element covered only by a sub-DPS gets its own reason line, not "no DPS options" |
| `[GAP-02]` | `../recommendations/coverage-and-gaps.md` | A reaction partner is any anomaly agent of another element, any role; lumen never is |
| `[GAP-03]` | `../recommendations/coverage-and-gaps.md` | Depth is for carries; a titled T0 sub-DPS adds no carry depth |
| `[GAP-04]` | `../recommendations/coverage-and-gaps.md` | The rating judges team types, not single best units; one premium team type is narrow |
| `[GAP-05]` | `../recommendations/coverage-and-gaps.md` | A sub-DPS backs the archetypes it joins; an untagged stunner (Roxy, Norma) is bucketed by `join` |
| `[GAP-06]` | `../recommendations/coverage-and-gaps.md` | A filled slot is still a gap when the best candidate is 1.5 tiers ahead (Grace T1.5 vs Velina) |
| `[GAP-07]` | `../recommendations/coverage-and-gaps.md` | An owned carry is judged against the teams the roster can field |
| `[GAP-08]` | `../recommendations/coverage-and-gaps.md` | The titled-T0 Depth bypass belongs to the titled unit |
| `[GAP-09]` | `../recommendations/coverage-and-gaps.md` | A promoted carry only stands in for a candidate it could replace (assist type) |
| `[PULL-05]` | `../recommendations/cards-and-priority.md` | `unitVerdicts` is the only verdict source, for every candidate |
| `[PULL-06]` | `../recommendations/cards-and-priority.md` | Banner T0s floor at High; off-banner T0s get nothing extra |
| `[PULL-07]` | `../recommendations/pull-engine.md` | Who can play together is decided by legal teams, honouring `archetypes.avoid` |
| `[PULL-08]` | `../recommendations/cards-and-priority.md` | The priority budget: 2 High, 4 Medium, ranked greedily the way a player picks pulls |
| `[CAL-01]` | `../engine/calibration.md` | The synthetic neutral boss is not in the fitting corpus |
| `[CAL-02]` | `../engine/calibration.md` | Archetype pooling, and why the map is a second staleness axis |
| `[CAL-03]` | `../engine/calibration.md` | `MIN_SELF_ANCHOR_CARRIES` is 3 |
| `[CAL-04]` | `../engine/calibration.md` | Pooling is one-way: a pooled archetype borrows the host's factor but never enters its anchor |
| `[CAL-06]` | `../engine/calibration.md` | Excellent starts at 353.0 (derived 353.3), to take in Claret on Sweeper; it moved no other rating |
| `[CAL-05]` | `../engine/calibration.md` | Per-archetype targets (anomaly 420; pooled armorer 405 on attack's anchor): a ruling about the meta, checked for staleness like the pools map |
| `[CTX-01]` | `../engine/unit-context.md` | Resolving onto the unit was shared mutable state, and nothing pinned the cleanup |
| `[FAV-01]` | `../ux/favorites.md` | A favorite is three ids sorted; ids only, newest first, capped at 12 |
| `[WALK-01]` | `../tooling/boss-walk.md` | A walk profile is the team's damage dealers; Orphie is a filler, Full AoD is its own profile; Seed (Cissia / Orphie / others) and Remielle+Velina (Phoenix / Aria / Promeia / others) have named partners plus an others bucket |
