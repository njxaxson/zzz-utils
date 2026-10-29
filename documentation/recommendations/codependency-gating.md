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

Phoenix's spec, by the owner's ruling (see [adjudications](../notes/adjudications.md#phoenixs-pull-ceiling-is-set-by-velina-and-remielle)):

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

An earlier version of this page said the scorer ignored `scaling.codependent` entirely. That was
wrong — `codependencyFulfilment` reads it directly and `codependencyFactor` is applied in three
places: a unit's tier credit, what a codependent *supplier* is worth, and what the team pours
into a codependent *consumer*.

What the scorer does: `scaling.codependent` says a unit's worth depends on the team meeting its
composition needs. The pull engine has always honoured that — it is why Remielle drops off a
roster with no anomaly agents — but the scorer used to charge the shortfall on only the ONE
conditional buff, through the per-buff underutilization penalty, and went on paying the unit as
a full body for everything else.

Remielle needs THREE anomaly-tagged bodies. On Nangong/Miyabi/Remielle there are two — Nangong
reaches anomaly through a pseudo-role, which her `countTag: "anomaly"` condition rightly does
not count — so her ATK buff resolved to 2 of 4 and her kit did not come together. She was
scoring 539 there against 201 for the same team with Lucy in the slot. Owner: "Rem's value
CRASHES when she isn't on triple-anomaly."

`codependencyFulfilment`/`codependencyFactor` fix this: fulfilment is read off the unit's own
team-scoped conditionals (no new annotation, no per-unit special case), and `codependencyFactor`
scales the unit's whole contribution toward a floor rather than gating it to zero — Remielle off
triple-anomaly still keeps her double ultimate, aftershock and luminize. A codependent unit with
no conditional buff (Ye Shunguang) reads 1 and is untouched.

### [CODEP-02] `anomalyProcSupply` mirrors team-scorer's anomaly-quantity rule, not `buffs.buildup`

The pull engine's step-1 check (above) needs its own arithmetic for the `anomaly` scaling key,
because it is supplied by bodies additively across the team rather than by one unit clearing a
threshold. `anomalyProcSupply` counts every non-lumen agent whose effective role includes anomaly
as one body (a lumen agent fills no gauge, not even for itself), plus any
`utility["anomaly:<element>"]` proc surplus — Alice's polarity assaults, the only holder today.

Earlier code searched for `buffs.buildup` instead — a real but different mechanic (an anomaly
*damage* buff) — so it found no providers and printed a note with no names in it.

This count is deliberately looser than the [partner ladder](partner-ladder.md)'s three-native-slot
count: a pseudo-anomaly unit like Nangong supplies procs here without filling one of Remielle's
three anomaly slots.

### [CODEP-03] A declared partner requirement is read by the pull engine only

Phoenix's damage collapses without Velina or Remielle, but nothing in her kit told the pull
engine. Her only scaling key is `am` (a foundational stat, skipped by check 1) and she has no
conditional buff (so check 2 passes her by). Her flag was inert: the same priority whether or not
you owned either partner. So `scaling.codependent` may be a conditional spec, with partners
written as kinds rather than ids (`[PRED-03]`).

**Pull engine only, deliberately.** The scorer already derives Phoenix's dependence mechanically —
vortex with Velina, Refringe with Remielle: `Phoenix/Remielle/Velina` 570.0,
`Phoenix/Velina/Yuzuha` 497.3, `Phoenix/Remielle/Burnice` 346.0 on Girtablullu. Discounting her
again through `[CODEP-01]` would charge the same shortfall twice. The scorer never resolves the
spec's values (`isCodependent` only asks whether one is set), so the declaration cannot reach a
score. Measured each time it changed: 0 corpus rows moved.

**Read off legal teams, not the roster.** The question is whether you can *field* her with a
partner, so the spec resolves against the teams check 4 already builds.

**A trap for any future scorer reader.** `hasUnit: "anomaly:lumen"` reads `getElement`, which
returns the morph target inside a scorer pass. The pull engine evaluates raw units, where nothing
is morphed, so it is correct here; a scorer reading this spec would see a morphed Remielle stop
matching.

The first version was 1/1/0 — either partner was no penalty, and neither was one rank down,
never removal. The owner revised it to the 3/2/1/0 table above when the value became a ceiling.

### [CODEP-04] A codependent value is a priority ceiling

`codependent` used to carry three meanings: `true` for the deduced checks, a numeric spec whose
shortfall dropped one rank (Phoenix), and Remielle's ladder, which was inferred from a buff and
was not in the value at all. They are now one 0–3 scale with one meaning in the pull engine — the
highest priority the unit may get — so a new codependent unit is designed by choosing a number or
a spec, not by finding the code path that happens to fit.

A ceiling never raises. Phoenix's level 3 on a Velina/Remielle roster only removes the cap; her
priority still comes from the gaps she fills there. The one way a level becomes a verdict is the
team card that a `countTag` clause gives ([PULL-01](partner-ladder.md#pull-01-the-team-card-in-pull-enginejs)).

`0` is a legal value, not an accident of falsiness: it is how to tell the pull engine never to
recommend a unit. `isCodependent` (team-scorer.js, shared) treats anything except absent, `null`
and `false` as codependent, so both engines agree on which units the word applies to.

### [CODEP-05] A damage-class buff needs a consumer

SAnby's flag was nearly inert in the pull engine. Check 1 skips both of her scaling keys
(`codependent`, `buffs`) and she has no conditional buff, so only team formation ever ran. Her
need — aftershock teammates for her aftershock buff — is a supply, so it is deduced rather than
declared: some legal team must hold a teammate whose `damage` has the buff's class (matched by
classifier base, `[CLS-01]`). A miss drops her one rank and names the S-rank limited dealers.

It fires only for damage-class buffs, because a stat buff such as ATK lands on anyone. Today
SAnby is the only codependent unit that gives one. Recommendations TEST 54 (b) pins it.
