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

Reasoning a maintainer needs *occasionally*, about **today's** code: if it explains the code, it
stays in the code and gets shorter; if it explains why the code isn't something else, it becomes a
tag. History, dates and measurements go in neither (CLAUDE.md "Writing documentation").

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
| `[FUND-01]` | `../concepts/elements-and-roles.md` | isDamageDealer is deliberately narrower than isDPS |
| `[LUM-01]` | `../concepts/lumen.md` | Lumen is exempt from the subdps "no reaction" cohesion charge |
| `[LUM-02]` | `../concepts/lumen.md` | No proc-damage buff reaches lumen, by any route |
| `[DISO-01]` | `../concepts/disorder-supply.md` | Do not net polarity against cycling supply |
| `[DISO-02]` | `../concepts/disorder-supply.md` | A carry's own disorder buff implies a disorder need, paid but never required |
| `[ARM-01]` | `../concepts/armorer-laceration-gash-maim.md` | Defense shred is a full-value armorer lever |
| `[ARM-03]` | `../concepts/armorer-laceration-gash-maim.md` | A DEF buff is a primary lever in the damage-lever dependency |
| `[ARM-04]` | `../concepts/armorer-laceration-gash-maim.md` | The second armorer is paid like a sub-DPS |
| `[ARM-05]` | `../concepts/armorer-laceration-gash-maim.md` | One shared pool, one Maim |
| `[ARM-06]` | `../concepts/armorer-laceration-gash-maim.md` | Two armorers with no stunner are a no-stunner team |
| `[CTR-01]` | `../concepts/counter-assist.md` | `CONTROL_QUICKTIME` is 17, just above the rest of its family |
| `[CTR-02]` | `../concepts/counter-assist.md` | Counter Assist is a role default plus an explicit override |
| `[DEFA-01]` | `../concepts/defensive-assists.md` | One rotation for requirement and count |
| `[DEFA-02]` | `../concepts/defensive-assists.md` | A selfish unit's assist type decides the whole chain |
| `[ARCH-01]` | `../archetypes/README.md` | Stunless shill credit sizing |
| `[ARCH-02]` | `../archetypes/README.md` | Primary carry selection ignores pseudo-DPS |
| `[ARCH-03]` | `../archetypes/README.md` | The monoshock calibration override |
| `[ARCH-04]` | `../archetypes/README.md` | Archetype fit calibration: intended is zero, avoid is -40 |
| `[ARCH-05]` | `../archetypes/README.md` | **Retired**, superseded by [SHILL-02]: The titled off-shill bonus is half the shill bonus, and used to be double it |
| `[ARCH-06]` | `../data-model/declared-archetypes.md` | The qualifier grammar |
| `[BUFF-01]` | `../data-model/buffs-and-debuffs.md` | Supplier buffs a damage type the consumer deals |
| `[BUFF-02]` | `../data-model/buffs-and-debuffs.md` | Anomaly crit-damage efficiency is 30%, not 0% |
| `[BUFF-03]` | `../data-model/buffs-and-debuffs.md` | Chain damage buff is priced on its own dial, not the provision rate |
| `[BUFF-04]` | `../data-model/buffs-and-debuffs.md` | BUFF_IMPACT is one table, sourced from MULT |
| `[BUFF-05]` | `../data-model/buffs-and-debuffs.md` | The three senses of an anomaly buff, and the bare key |
| `[BUFF-06]` | `../data-model/buffs-and-debuffs.md` | A damage-type buff is rated by how central the type is to its kit |
| `[BUFF-07]` | `../data-model/buffs-and-debuffs.md` | Three anomaly buffs, three gates, all flat |
| `[BUFF-08]` | `../data-model/buffs-and-debuffs.md` | A proc-damage buff landing on its own owner counts at 15% |
| `[BUFF-09]` | `../data-model/buffs-and-debuffs.md` | A self-targeted buff is split off once, and priced like a teammate's |
| `[BUFF-10]` | `../data-model/buffs-and-debuffs.md` | Anomaly crit is a property of anomaly damage, not a proc-damage buff |
| `[BUFF-11]` | `../data-model/buffs-and-debuffs.md` | A chain buff reaches a sub-DPS stunner at the sub-DPS share |
| `[BUFF-12]` | `../data-model/buffs-and-debuffs.md` | A wind or lumen consumer cannot use a disorder buff; polarity can |
| `[BUFF-13]` | `../data-model/buffs-and-debuffs.md` | Ultimate-damage buff (`buffs.ultimates`), priced by frequency and role |
| `[BUFF-16]` | `../data-model/buffs-and-debuffs.md` | Flat ATK is priced as its own damage multiplier |
| `[BUFF-17]` | `../data-model/buffs-and-debuffs.md` | A stunless carry keeps 0.7 of a chain-damage buff |
| `[BUFF-18]` | `../data-model/buffs-and-debuffs.md` | A chain-damage buff scales with the carry's chain centrality |
| `[BUFF-19]` | `../data-model/buffs-and-debuffs.md` | Trigger's kit is modeled with two stand-ins: an always-on damage buff and `damage.basic: 2.5` |
| `[BUFF-15]` | `../data-model/buffs-and-debuffs.md` | A stun multiplier is priced by its percentage, not its weight |
| `[BUFF-14]` | `../data-model/buffs-and-debuffs.md` | A weight-1 damage tag is a third of a recipient |
| `[COH-01]` | `../engine/cohesion.md` | A unit PLAYING support is judged as one, even with a DPS tag |
| `[COH-02]` | `../engine/cohesion.md` | The element-buff menu, and Lighter |
| `[COH-03]` | `../engine/cohesion.md` | Delivery is priced at the square root of the L4 coefficient |
| `[COH-05]` | `../engine/cohesion.md` | A DPS supplier's buff: weight 3 asks everyone, below 3 asks the damage dealers |
| `[COMP-01]` | `../engine/l4-components.md` | The conventional-fit credit |
| `[COMP-02]` | `../engine/l4-components.md` | Totalize: no recovery double count, and a lower totalize-qty rate |
| `[COMP-03]` | `../engine/l4-components.md` | A declared quick-assist need is met once |
| `[COMP-04]` | `../engine/l4-components.md` | A stunner sub-DPS is paid for her own damage |
| `[TEAM-01]` | `../concepts/additional-abilities-join.md` | A faction join is met by any teammate of that faction |
| `[TWM-01]` | `../engine/teamwork-multiplier.md` | Why SAnby is not double-charged |
| `[TWM-02]` | `../engine/teamwork-multiplier.md` | Two views of cohesion, so an unmet weight-2 need does not cost the boss matchup |
| `[TWM-03]` | `../engine/teamwork-multiplier.md` | An idle pseudo-role caps cohesion — on a neutral carry only |
| `[TWM-04]` | `../engine/teamwork-multiplier.md` | A rare gating need is a threshold, charged as a factor on cohesion |
| `[ULT-01]` | `../engine/ultimates-two-channel.md` | Frequency is its own axis, and chain:extra is self-provision |
| `[ULT-02]` | `../engine/ultimates-two-channel.md` | A weak ultimate earns a fraction of a free ultimate, not zero |
| `[ULT-03]` | `../engine/ultimates-two-channel.md` | A greedy ultimate-scaler doubles the value of a free ultimate |
| `[BURST-02]` | `../data-model/burst-weights.md` | `damage.scar` multiplies the whole burst |
| `[BURST-01]` | `../data-model/burst-weights.md` | Ultimate and enhanced rungs run to 4 |
| `[SCAL-01]` | `../data-model/scaling.md` | Need keys are a separate namespace from damage keys |
| `[SCAL-02]` | `../data-model/scaling.md` | needSeverity is convex, and reads the coerced weight |
| `[SCAL-03]` | `../data-model/scaling.md` | Exploiting a longer stun window needs two gates |
| `[SCAL-04]` | `../data-model/scaling.md` | A need of 1 is an appetite, not a dependency |
| `[SCAL-05]` | `../data-model/scaling.md` | `scaling.maim` is paid per teammate armorer, never by the consumer |
| `[SCAL-06]` | `../data-model/scaling.md` | `scaling.abloom` is fed by every abloom applier on the team, the consumer included |
| `[SCAL-07]` | `../data-model/scaling.md` | A chain need's rate scales with its weight |
| `[SCAL-08]` | `../data-model/scaling.md` | An attacker whose kit an element's anomaly switches on: a flat kit switch |
| `[SCAL-09]` | `../data-model/scaling.md` | Two dominant carries clash: a heavy team factor, not a disqualification |
| `[SCAL-10]` | `../data-model/scaling.md` | The attacker need is fed only by a non-dominant attacker |
| `[CODEP-01]` | `../recommendations/codependency-gating.md` | The scorer reads scaling.codependent as a discount, not a gate |
| `[CLS-01]` | `../data-model/mechanics-overview.md` | `:` is a classifier, and two stems are exempt |
| `[FIELD-01]` | `../data-model/pseudorole.md` | Conditional `onfield` needs a raw resolver, and `isSharedField` reads it too |
| `[WEAK-01]` | `../data-model/boss-object.md` | A boss weakness understands element variants |
| `[WEAK-02]` | `../data-model/boss-object.md` | The crit-damage weakness pays every damage dealer by crit exposure |
| `[WEAK-03]` | `../data-model/boss-object.md` | The buildup debuff: self-excluded, carries only, and it leaves proc surpluses alone |
| `[WEAK-04]` | `../data-model/boss-object.md` | **Retired**, now a −1 rating priced by [SHILL-02]: A content debuff is a mitigable anti-shill: the targeted archetype always pays part of it |
| `[SHILL-01]` | `../data-model/boss-object.md` | A boss rates each archetype and role, from −2 to +2 |
| `[SHILL-02]` | `../data-model/boss-object.md` | Ratings price the team through one proportional factor |
| `[SHILL-03]` | `../data-model/boss-object.md` | On its own +2 boss, a carry pays part of its off-element penalty |
| `[SHILL-05]` | `../data-model/boss-object.md` | Each further favored unit on one team earns less |
| `[SHILL-04]` | `../data-model/boss-object.md` | On a wind-state boss, an anomaly carry that can't use the state is rated −1 |
| `[AP-01]` | `../data-model/stats.md` | Effective Anomaly Proficiency is a property of the unit, not the team |
| `[AP-02]` | `../data-model/stats.md` | Disorder damage reads proc damage; the disorder NEED does not |
| `[AP-03]` | `../data-model/stats.md` | Luminize and Refringe scale on Proficiency, never on raw proc damage |
| `[AP-04]` | `../data-model/stats.md` | Mastery is geometric, buildup buffs saturate, and the curve is anchored at 2 |
| `[VTX-01]` | `../concepts/anomaly-reactions.md` | The vortex tier is a pooled mean, not a max |
| `[VTX-02]` | `../concepts/anomaly-reactions.md` | The wasted-vortex gate reads a carry's OWN tier |
| `[VTX-03]` | `../concepts/anomaly-reactions.md` | AP scales the vortex payout, never the stored tier |
| `[VTX-04]` | `../concepts/anomaly-reactions.md` | Tier values are compressed at the square root before payout, anchored at 2 |
| `[VTX-05]` | `../concepts/anomaly-reactions.md` | A vortex event has one damage number, and it is paid once |
| `[ANOM-01]` | `../concepts/anomaly-reactions.md` | Abloom is damage, and it is also a reaction |
| `[ANOM-02]` | `../concepts/anomaly-reactions.md` | Disorder-damage buffs scale the implicit disorder bonus |
| `[CODEP-02]` | `../recommendations/codependency-gating.md` | `anomalyProcSupply` mirrors team-scorer's anomaly-quantity rule, not `buffs.buildup` |
| `[CODEP-03]` | `../recommendations/codependency-gating.md` | A declared partner requirement is read by the pull engine only |
| `[CODEP-04]` | `../recommendations/codependency-gating.md` | A codependent value is a priority ceiling |
| `[CODEP-05]` | `../recommendations/codependency-gating.md` | A damage-class buff needs a consumer |
| `[CODEP-06]` | `../recommendations/codependency-gating.md` | A carry whose declared team is full wants no stunner or support |
| `[CODEP-07]` | `../recommendations/gap-cards.md` | A pull that completes an owned codependent's team comes first |
| `[CODEP-08]` | `../recommendations/gap-cards.md` | Trigger, SAnby and Orphie: the one hand-written team |
| `[PULL-01]` | `../recommendations/partner-ladder.md` | The team card in `pull-engine.js` |
| `[PRED-01]` | `../data-model/predicates.md` | `optional` — a conditional buff that is allowed not to fire |
| `[PRED-02]` | `../data-model/predicates.md` | `allOf`, `othersDisorder`, and two-pass role activation |
| `[PRED-03]` | `../data-model/predicates.md` | `hasRole`, one shared evaluator, and the no-team defaults |
| `[PRED-04]` | `../data-model/predicates.md` | `minRank` and `othersReact` |
| `[PRED-05]` | `../data-model/predicates.md` | `tag` — the recipient's native class, not its effective role |
| `[PULL-02]` | `../recommendations/pull-engine.md` | The codependency/ladder penalty is per unit, not per card |
| `[BUCK-01]` | `../bucketing/deadly-assault.md` | Why the rank band is 0.02 with a floor of 5 |
| `[BUCK-02]` | `../bucketing/deadly-assault.md` | Superseded by [BUCK-04]: a pinned solve no longer widens a cut |
| `[BUCK-03]` | `../bucketing/deadly-assault.md` | Why allocations are ordered by total, not by rank |
| `[BUCK-04]` | `../bucketing/deadly-assault.md` | [BUCK-02] Superseded by a pinned solve no longer widens a cut |
| `[LEN-01]` | `../engine/element-resistance.md` | Why lenient mode keeps a stunnerless team on a stun-shill boss |
| `[LEN-02]` | `../engine/element-resistance.md` | Why lenient mode allows one missing defensive assist |
| `[LEN-03]` | `../engine/element-resistance.md` | Why lenient mode prices a resisted or anti-typed DPS instead of disqualifying it |
| `[LEN-04]` | `../engine/element-resistance.md` | Why a lenient result is never labelled better than OK |
| `[LEN-05]` | `../engine/element-resistance.md` | Lenient mode never charges for element |
| `[ELEM-01]` | `../engine/element-resistance.md` | The element matchup is one factor per team |
| `[ELEM-02]` | `../engine/element-resistance.md` | On a wind-weak boss, an anomaly carry beside wind anomaly is not off-element |
| `[PIPE-01]` | `../engine/layers.md` | The solo-carry bonus is sized against the mechanics it sits beside |
| `[PIPE-02]` | `../engine/layers.md` | The supportless factor is the whole judgement now |
| `[PIPE-03]` | `../engine/layers.md` | A `join` that mandates a second carry |
| `[PIPE-04]` | `../engine/layers.md` | Ceding the field cedes the primary role |
| `[PIPE-05]` | `../engine/layers.md` | A stunner beside a stunless carry holds a second support's slot |
| `[PIPE-06]` | `../engine/layers.md` | The title is paid once |
| `[PIPE-07]` | `../engine/layers.md` | L2 tier credit is a table |
| `[PIPE-08]` | `../engine/layers.md` | A DPS unit's credit shares come from one function |
| `[PIPE-09]` | `../engine/layers.md` | The engine scores a unit at its scoring tier, not its displayed tier |
| `[ARM-07]` | `../concepts/armorer-laceration-gash-maim.md` | Maim is a burst fired at will, and its base is sized as one |
| `[COMP-05]` | `../engine/l4-components.md` | Rupture no-fuss credit |
| `[AOD-01]` | `../data-model/unit-object.md` | Why the Angels of Delusion are declared, and how the bonus is sized (now 35) |
| `[PULL-03]` | `../recommendations/mechanics-fit-score.md` | The recovery debuff reads the scorer's burst model |
| `[PULL-04]` | `../recommendations/mechanics-fit-score.md` | A carry's self-targeted buff is credited to the teammate who switches it on |
| `[GAP-01]` | `../recommendations/coverage-and-gaps.md` | An element with only a sub-DPS is not an element with nothing |
| `[GAP-02]` | `../recommendations/coverage-and-gaps.md` | A reaction partner must be able to react |
| `[GAP-03]` | `../recommendations/coverage-and-gaps.md` | Depth is for carries |
| `[GAP-04]` | `../recommendations/coverage-and-gaps.md` | The rating judges team types, not single best units |
| `[GAP-05]` | `../recommendations/coverage-and-gaps.md` | A sub-DPS backs the archetypes it joins |
| `[GAP-06]` | `../recommendations/coverage-and-gaps.md` | A filled slot is still a gap when the candidate is far ahead |
| `[GAP-07]` | `../recommendations/coverage-and-gaps.md` | An owned carry is judged against the teams the roster can field |
| `[GAP-08]` | `../recommendations/coverage-and-gaps.md` | The titled-T0 Depth bypass belongs to the titled unit |
| `[GAP-09]` | `../recommendations/coverage-and-gaps.md` | A promoted carry only stands in for a candidate it could replace |
| `[GAP-10]` | `../recommendations/gap-cards.md` | Weak-coverage words match the tier of the unit you own |
| `[GAP-11]` | `../recommendations/gap-cards.md` | No carry worth building on: the stunner card sits below the DPS cards |
| `[GAP-12]` | `../recommendations/gap-cards.md` | Stunner depth is per team type |
| `[PULL-05]` | `../recommendations/cards-and-priority.md` | `unitVerdicts` is the only verdict source |
| `[PULL-06]` | `../recommendations/cards-and-priority.md` | The banner-T0 floor |
| `[PULL-07]` | `../recommendations/pull-engine.md` | Who can play together is decided by legal teams |
| `[PULL-08]` | `../recommendations/cards-and-priority.md` | The priority budget, and the roster it was built from |
| `[PULL-09]` | `../recommendations/who-is-a-pull.md` | Never a pull, narrow pulls, and who suggestions are built on |
| `[PULL-10]` | `../recommendations/codependency-gating.md` | A codependent pull is capped by its partner, never sold with one |
| `[PULL-11]` | `../recommendations/cards-and-priority.md` | A gap's ladder |
| `[PULL-12]` | `../recommendations/scenario-tables.md` | One row per roster, and checks every row must pass |
| `[PULL-13]` | `../recommendations/gap-cards.md` | Cards are gaps, and a unit is listed on every gap it fills |
| `[PULL-14]` | `../recommendations/coverage-and-gaps.md` | Support gaps are per archetype, by coverage level |
| `[PULL-15]` | `../recommendations/pull-engine.md` | A stunless carry is recommended only the stunners its synergy names |
| `[PULL-16]` | `../recommendations/mechanics-fit-score.md` | Wind and lumen are never disorder partners |
| `[CAL-01]` | `../engine/calibration.md` | The synthetic neutral boss is not in the fitting corpus |
| `[CAL-02]` | `../engine/calibration.md` | Archetype pooling, and why the map is checked separately |
| `[CAL-03]` | `../engine/calibration.md` | `MIN_SELF_ANCHOR_CARRIES` is 3 |
| `[CAL-04]` | `../engine/calibration.md` | Pooling is one-way: the pooled archetype never sets the host's anchor |
| `[CAL-06]` | `../engine/calibration.md` | Excellent starts at 353.0, not the derived 353.3 |
| `[CAL-05]` | `../engine/calibration.md` | Per-archetype targets: an archetype's ceiling can sit above the others |
| `[CTX-01]` | `../engine/unit-context.md` | Resolving onto the unit was shared mutable state, and nothing pinned the cleanup |
| `[FAV-01]` | `../ux/favorites.md` | Identity and storage |
| `[WALK-01]` | `../tooling/boss-walk.md` | What a profile is |