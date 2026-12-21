# FEATURE: Every curve in the scorer earns its place

**Status:** partly done. Steps 1, 2 and 4 are done: [PIPE-07], [PIPE-08], named floors with the
`floored` helper, display-only rounding and the `scoreBossMatchup` split. Two items remain open.

## The goal

Every number and curve in `team-scorer.js` should be either **something the game does** (Mastery
adding 20% more procs per point) or **a named, tagged judgement** whose shape someone can read and
question. The risk this guards against is opacity: a change whose effects nobody can predict from
the code.

## Open item 1: re-check the vortex square root without the soft cap

The comments beside both square roots ([VTX-04]) (`scaleImpact`, `vortexValue`) once leaned on the L4 soft
cap, which is gone ([known pitfalls](../notes/known-pitfalls.md)). [COH-03] gives a cap-free reason
for `scaleImpact`. `vortexValue`'s reasoning needs re-measuring against today's engine, not just
rewording. If it fails, the change goes through the normal predict-and-delta loop.

## Open item 2: plot the support-utilization chain before touching it

**Where:** `computeBuffUtilization`, `scoreInherentQuality`, `computeTeamworkMultiplier`.

A support's "how much of my kit is landing" figure passes through a floor and slope, damping by
`scaling.buffs / 3`, squaring in cohesion, the weighted geometric mean, `COHESION_FLOOR`, and the
structure factor. The same number also feeds the L2 quality gate (squared again, so 30%
utilization keeps about 9% of quality credit) and the mismatched-support override. Squaring after
a floor partly undoes the floor, and nobody has written down the end-to-end curve.

**Change:** measure first. Take five or six real support lines across archetypes, sweep each
support's utilization from 0 to 1 with the rest held fixed, and plot the final score. If the curves
share one simple shape, replace the chain with it; if not, the plot shows which step does the real
work and the rest are candidates for removal.

**Proof:** a prediction written down before the change, then `score-delta.mjs` with zero exceptions.

## What stays as it is

Audited and principled; don't simplify: Mastery as a power of 1.2 and saturating buildup
(`procRate`, `buildupRate`); the log-curve disorder surplus (`effectiveDisorderSupply`) and its
boss-weakness sibling; the weighted geometric mean in [cohesion](../engine/cohesion.md); need
severity rising with the square of the declared weight ([SCAL-02]); the loud `throw` guards.

The square roots exist because L4 buff points are tuned for ranking, not damage, and are wildly
spread (sheer far above ATK). Scoring buffs as real damage increases would remove the need for
them, but that is a much larger project and not part of this spec.

## Open questions

* Open item 2's sample: which support lines best represent each archetype? [CONFIRM: sample teams]

## Related

* [Intent-sized tests](intent-sized-ranking-tests.md): band-sized assertions make open item 2's
  measurements easier to judge, and its `partners` suite is the one that item moves.
