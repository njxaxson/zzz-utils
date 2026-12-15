# Codependency Gating

Some units are non-functional without specific partners. Recommending one to a roster that
cannot support it is actively bad advice — worse than saying nothing.

Units with a `scaling.codependent` value run a dependency check before they are allowed to
surface. Currently that is **Remielle, SAnby, Ye Shunguang and Phoenix**.

## What a `codependent` value means

The value is a normal 0–3 weight. In the pull engine it is a **ceiling**: the highest priority
the unit may ever get. It never raises a unit. The unit's actual priority still comes from what
the roster needs, and the ceiling only caps it. See [CODEP-04](#codep-04-a-codependent-value-is-a-priority-ceiling).

| Value | Pull engine | Scoring engine |
|----|----|----|
| absent / `null` / `false` | Not codependent. No checks, no ceiling | Not codependent |
| `0` | Codependent, ceiling **none**: never recommended, even as a banner T0 | Codependent |
| `1` / `2` / `3` | Codependent, constant ceiling **Low / Medium / High**. `3` means no cap, so only the deduced checks apply | Codependent |
| `{ cases }` | Codependent. The ceiling is the level the **best legal team** resolves to | Codependent, exactly as a scalar |

**The scorer never reads the number.** It uses the value only to know whether the unit is
codependent, and deduces the discount from the unit's own team-scoped conditional buffs
(`codependencyFulfilment` / `codependencyFactor`, [CODEP-01](#codep-01-the-scorer-reads-scalingcodependent-as-a-discount-not-a-gate)).
A unit with no such buff (SAnby, Ye Shunguang) reads 1 and is untouched.

**Do not write `true`.** It reads as 1 under the shared weight convention, which is a Low
ceiling. Mechanics TEST 53 fails if any unit declares it.

## Deduced or declared?

**Deduce (scalar `3`) when the need is a supply.** You can name the key a partner provides, and
both engines already reason about who supplies it.

* **Ye Shunguang** — `scaling.veils: 2`. Check 1 below looks for Sunna or Zhao.
* **SAnby** — her `buffs.aftershock` needs a teammate who deals aftershock. Check 5 below.
* **Remielle, in the scorer** — her ATK buff's `countTag: anomaly` conditional is her composition need.

**Declare (`{ cases }`) when the need is a composition.** It depends on how the teammates relate
to each other or how they rank — element reactions, rank, graded partner quality — and no single
supplied key captures that. The scorer gets these right because it scores whole teams. The pull
engine has no reaction model, so it needs the declaration.

* **Phoenix** — her scaling is `am`, which no teammate supplies. Her dependence is vortex with
  Velina and Refringe with Remielle.
* **Remielle, in the pull engine** — rank (Piper), whether the other two react, and Velina.

Rule of thumb: if you can name the key a partner supplies, put it in `scaling` or `buffs` and use
`3`. If you have to describe the team, declare a spec.

## The deduced checks

These run for every codependent value.

**1. Specialist provider check.** Does the roster contain a provider for each specialist
[`scaling`](../data-model/scaling.md) key?

Skipped, so they never trigger a false dependency:

* Naturally available keys — `chains`, `ultimates` (see
  [the two-channel model](../engine/ultimates-two-channel.md))
* Foundational stats
* The `buffs` and `codependent` meta-flags, and `greedy`

**2. Conditional buff feasibility.** For team-scoped conditional buffs, compute the best level
achievable given the roster. At or below half the maximum, the unit cannot function as designed.

**3. Disorder feasibility.** A unit with `scaling.disorders` needs a different-base-element,
non-wind anomaly or pseudo-anomaly partner. See
[disorder supply](../concepts/disorder-supply.md).

**4. Team formation.** Can at least one legal three-person team be built at all? See
[join](../concepts/additional-abilities-join.md).

**5. Buff consumer.** A damage-class buff the unit gives teammates (aftershock, abloom, chain,
polarity, totalize) needs a teammate who deals that damage, on some legal team. See
[CODEP-05](#codep-05-a-damage-class-buff-needs-a-consumer).

| Finding | Consequence |
|----|----|
| Cannot form a team, or cannot activate buffs | The unit is **removed from every gap candidate list entirely** |
| Partial activation, or any other unmet need | The recommendation drops one priority rank, with a note naming the missing providers |

Removal rather than deprioritisation is the right answer for the hard cases, because the gap's
*reasoning* would not apply. Telling a player that Remielle fills their anomaly gap is wrong if
they own nobody who can proc anomalies for her — she would not fill it.

## The declared ceiling

A `{ cases }` spec is resolved against every legal team the roster can field with the unit, and
the best team's level is the ceiling. It **replaces** the deduced drop above rather than stacking
with it: both answer whether the roster can run the unit, and the spec is the better-informed
answer. The deduced removals still apply.

* **Level 0** removes the unit.
* **Below the spec's maximum**, a note names every unowned unit that, swapped into the best team,
  reaches the maximum.
* **A `countTag` clause** gives the unit a team card, so the level is also its verdict. That is
  the [partner ladder](partner-ladder.md), and Remielle is the only unit with one.

Phoenix's spec, by owner ruling (Velina is the partner that matters most; neither partner means she is never recommended):

```json
"codependent": { "cases": [
    { "when": { "allOf": [ { "hasUnit": "anomaly:wind" }, { "hasUnit": "anomaly:lumen" } ] }, "value": 3 },
    { "when": { "hasUnit": "anomaly:wind" }, "value": 2 },
    { "when": { "hasUnit": "anomaly:lumen" }, "value": 1 },
    { "value": 0 }
] }
```

Velina and Remielle: no cap. Velina only: Medium. Remielle only: Low. Neither: not recommended.
Recommendations TEST 53 compares each roster against a clone of Phoenix with the declaration
stripped, so it measures the ceiling, not a rank the priority budget `[PULL-08]` could move.

## Code notes

### [CODEP-01] The scorer reads scaling.codependent as a discount, not a gate

`scaling.codependent` says a unit's worth depends on the team meeting its composition needs.
`codependencyFulfilment` reads it, and `codependencyFactor` is applied in three places: a unit's
tier credit, what a codependent *supplier* is worth, and what the team pours into a codependent
*consumer*. Charging the shortfall only through the per-buff underutilization penalty would pay
the unit as a full body for everything else.

Remielle needs THREE anomaly-tagged bodies. On Nangong/Miyabi/Remielle there are two — Nangong
reaches anomaly through a pseudo-role, which her `countTag: "anomaly"` condition rightly does not
count — so her kit does not come together. Owner: "Rem's value CRASHES when she isn't on
triple-anomaly."

Fulfilment is read off the unit's own team-scoped conditionals (no new annotation, no per-unit
special case), and the factor scales the whole contribution toward a floor rather than to zero —
Remielle off triple-anomaly keeps her double ultimate, aftershock and luminize. A codependent unit
with no conditional buff (Ye Shunguang) reads 1 and is untouched.

### [CODEP-02] `anomalyProcSupply` mirrors team-scorer's anomaly-quantity rule, not `buffs.buildup`

The `anomaly` scaling key is supplied by bodies additively across the team, not by one unit
clearing a threshold, so step 1 needs its own arithmetic. `anomalyProcSupply` counts every
non-lumen agent whose effective role includes anomaly as one body (a lumen agent fills no gauge,
not even its own), plus any `utility["anomaly:<element>"]` proc surplus — Alice's polarity
assaults, the only holder today. `buffs.buildup` is the wrong thing to search: it is an anomaly
*damage* buff, and finds no providers.

This count is deliberately looser than the [partner ladder](partner-ladder.md)'s three-native-slot
count: a pseudo-anomaly unit like Nangong supplies procs here without filling one of Remielle's
three anomaly slots.

### [CODEP-03] A declared partner requirement is read by the pull engine only

Phoenix's damage collapses without Velina or Remielle, but her kit gives the deduced checks
nothing to see: her only scaling key is `am` (foundational, skipped by check 1) and she has no
conditional buff (check 2). So `scaling.codependent` may be a conditional spec, with partners
written as kinds rather than ids (`[PRED-03]`).

**Pull engine only, deliberately.** The scorer already derives Phoenix's dependence mechanically —
vortex with Velina, Refringe with Remielle (on Girtablullu `Phoenix/Remielle/Velina` 570.0 vs
`Phoenix/Remielle/Burnice` 346.0). Discounting her again through `[CODEP-01]` would charge the same
shortfall twice. The scorer never resolves the spec's values (`isCodependent` only asks whether
one is set), so the declaration cannot reach a score.

**Read off legal teams, not the roster.** The question is whether you can *field* her with a
partner, so the spec resolves against the teams check 4 already builds.

**A trap for any future scorer reader.** `hasUnit: "anomaly:lumen"` reads `getElement`, which
returns the morph target inside a scorer pass. The pull engine evaluates raw units, so it is
correct here; a scorer reading this spec would see a morphed Remielle stop matching.

The levels are the owner's 3/2/1/0 table above.

### [CODEP-04] A codependent value is a priority ceiling

`codependent` is one 0–3 scale with one meaning in the pull engine — the highest priority the unit
may get — replacing three ad hoc meanings, so a new codependent unit is designed by choosing a
number or a spec, not by finding the code path that happens to fit.

A ceiling never raises. Phoenix's level 3 on a Velina/Remielle roster only removes the cap; her
priority still comes from the gaps she fills there. The one way a level becomes a verdict is the
team card that a `countTag` clause gives ([PULL-01](partner-ladder.md#pull-01-the-team-card-in-pull-enginejs)).

Remielle's spec is the owner's triple-anomaly table: under two other anomaly agents is 0, two only via Piper is Low, two S-ranks without Velina is Medium, Velina plus another S-rank is High. Carries such as Aria and Jane Doe count as bodies, because the team is three anomaly agents.

`0` is a legal value, not an accident of falsiness: it tells the pull engine never to recommend a
unit. `isCodependent` (team-scorer.js, shared) treats anything except absent, `null` and `false`
as codependent, so both engines agree on which units the word applies to.

### [CODEP-05] A damage-class buff needs a consumer

Check 1 skips both of SAnby's scaling keys (`codependent`, `buffs`) and she has no conditional
buff. Her need — aftershock teammates for her aftershock buff — is a supply, so it is deduced
rather than declared: some legal team must hold a teammate whose `damage` has the buff's class
(matched by classifier base, `[CLS-01]`). A miss drops her one rank and names the S-rank limited
dealers. It fires only for damage-class buffs, because a stat buff such as ATK lands on anyone;
SAnby is the only codependent unit that gives one. Pinned by recommendations TEST 54 (b).

### [PULL-10] A codependent pull is capped by its partner, never sold with one

No gap ever offers partners for a unit you do not own. A candidate held back by a partner it lacks
(the providers of an unmet team dependency, or its ceiling's `better` units when the ceiling
leaves it Low) is rated no higher than the best of those partners, and is dropped when none of
them is recommended. Verdicts are judged once, then again with the caps. On a Remielle + Vivian
roster Velina is High and Phoenix follows her; Vivian is never a carry, so she never lifts the
cap. A plain upgrade note ("reaches full potential with") needs no partner unless the unit is Low.
Pinned by recommendations TEST 61, TEST 69 (d) and sweep invariants (g), (m).

### [CODEP-06] A carry whose declared team is full wants no stunner or support

`fillsOwnTeam`: the top case of a conditional codependent spec names both teammates (Phoenix: a
wind and a lumen anomaly). Such a carry drives no stunner, support or supplier gap, and when every
anomaly carry is one, a reaction partner or sub-DPS must fit its declared team
(`fitsDeclaredTeam`): Velina for Phoenix, not Nangong, Vivian or Burnice. Pinned by TEST 69
(a), (b), (f) and sweep invariant (k).

