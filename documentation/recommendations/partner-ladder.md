# The partner ladder

## The problem, concretely

You don’t own Remielle. Should the engine tell you to pull her?

It depends almost entirely on whether you can build the team she needs. Remielle only works
inside a [triple-anomaly](../archetypes/triple-anomaly.md) team, so the question is whether your
roster supplies the other two anomaly agents, and how good they are.

## The rule

This is the owner's stated table. It lives in **data**, as Remielle's `scaling.codependent`
spec, and the pull engine resolves it over every legal team the roster can field with her
([codependency gating](codependency-gating.md#the-declared-ceiling)).

| Your roster has | Level | Remielle is |
|----|----|----|
| Fewer than two other anomaly agents | 0 | not recommended at all |
| Two others, but only by counting an A-rank (Piper) | 1 | Low |
| Two other S-rank anomaly agents, but no Velina | 2 | Medium |
| Velina and another S-rank anomaly agent | 3 | High |

```json
"codependent": { "cases": [
    { "when": { "allOf": [ { "countTag": "anomaly", "minCount": 3, "minRank": "S" },
                           { "hasUnit": "anomaly:wind" }, { "othersReact": true } ] }, "value": 3 },
    { "when": { "allOf": [ { "countTag": "anomaly", "minCount": 3, "minRank": "S" },
                           { "othersReact": true } ] }, "value": 2 },
    { "when": { "countTag": "anomaly", "minCount": 3 }, "value": 1 },
    { "value": 0 }
] }
```

**It does not matter whether she is on a banner.** Because the spec has a `countTag` clause, she
gets a team card whose priority is the level, and the level is also her ceiling. So the level is
her verdict: she is raised to it and capped there. A Medium or Low may still fall out of the
visible list when the roster has more pressing needs; the banner tile shows the verdict either
way.

"Velina" is the **vortex partner**: `hasUnit: "anomaly:wind"`, written as a kind rather than an
id. Today that is Velina alone. It replaced a partner score (tier quality plus synergy bonuses,
cutoff 100) that also picked out only Velina.

Any agent tagged `anomaly` counts as a body — carries included. Aria and Jane Doe together are
two S-rank anomaly agents, so they put Remielle at Medium. `countTag` reads native tags, so a
pseudo-anomaly unit such as Nangong supplies procs but does not fill one of the three slots.

## The third-slot check

Remielle is lumen and starts no reaction herself, so the two bodies beside her must bring two
different elements — `othersReact`, where a wind body always differs, through vortex. A roster
whose anomaly agents all share one element can field the team but nothing reacts, and lands on
Low with a note saying so. See [PRED-04](../data-model/predicates.md#pred-04-minrank-and-othersreact).

## What the player sees

| Situation | What appears |
|----|----|
| Level 1–3 | A card titled *Remielle: Triple-Anomaly Team* — "Remielle completes a triple-anomaly team with your X and Y" |
| Level 0 | No card; she is removed from every list |
| Nothing reacts | *Your X and Y share an element — nothing for them to react with* |
| Below the top case | *Remielle can work with these anomaly agents, but your best teams would include Y* — Y is every unowned unit that, swapped into her best team, reaches level 3. A team line naming the same owned units ("Remielle completes a triple-anomaly team with your Miyabi and Yanagi") replaces her synergy line |

## It replaces the deduced drop, it does not stack

A unit with a declared spec does **not** also take the deduced one- or two-rank
[codependency](codependency-gating.md) drop. Both answer the same question — can this roster
actually run this unit — and the spec is the better-informed answer, so charging twice would
double-count. The deduced *removals* (no legal team, buffs cannot activate) still apply.

## Who grows a ladder

Any codependent unit whose `{ cases }` spec has a `countTag` clause: that clause describes a team
the pull completes, so the unit gets the team card. The card's size and tag come from the lowest
non-zero case. **Remielle is the only one today.** Phoenix declares a spec without `countTag`,
so she gets a ceiling but no card.

## What stays broken

* **The pull engine still never asks the scorer** how good the resulting team is. The table is
  the owner's judgement of team quality, not a measurement of it. Brute-force scoring was
  rejected on scaling grounds when PULL-009 was closed: scoring every legal team against every
  boss per candidate grows with bosses × agents.
* **A `synergy.units` annotation** was tried for this once and rejected: it did not move the
  recommendation, and in the scorer it lifted `Promeia/Remielle/Velina` by 80 points as a side
  effect. Do not reach for it again without measuring both halves.

## Related

* [Pull engine](pull-engine.md) — the flow this sits in
* [Codependency gating](codependency-gating.md) — the value scale and the deduced checks
* [Cards and priority](cards-and-priority.md) — where the level becomes the verdict
* [Triple anomaly](../archetypes/triple-anomaly.md) — the team shape this is all about

## Code notes

### [PULL-01] The team card in `pull-engine.js`

`codependenceCeiling` resolves the spec and returns the level, the card's tag and size, the pair
the card names, the `better` units and the `blocked` flag. `detectLadderTeam` turns that into the
card, and `unitVerdict` raises the unit to its level.

Before PULL-009 this was a hand-coded block (`getPartnerLadder`, `ladderCountTag`, `LADDER_*`)
that grew only for a unit with a `countTag` conditional **buff**, and scanned the roster rather
than legal teams. Moving it into data was checked against the old code on every subset of the
twelve other anomaly agents (4,096 rosters): no verdict, `blocked` flag or named pair changed.
One note did change. With Piper + Velina, the old code named no "full potential" partner, because
Velina was already owned. The new code names the S-rank anomaly agents that would replace Piper,
which the owner's table says is the High team. When two units in the pair have the same tier,
their order in the card sentence can differ from the old code.

Earlier still, the table replaced a fitted score ladder (cutoffs 100/60/50 over five sub-DPS)
whose only path to a verdict was the titled-T0 "Anomaly Depth" card — a card that claimed
Remielle added carry depth ([GAP-03](coverage-and-gaps.md)).
