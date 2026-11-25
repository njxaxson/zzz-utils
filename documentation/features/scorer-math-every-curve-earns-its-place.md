# FEATURE: Every curve in the scorer earns its place

**Status:** partly done, 2026-11-25, as part of the nuanced-archetype-shill round.

| Item | State |
|----|----|
| Step 1 | **Done** [PIPE-07] |
| Step 2 | **Done**, except the [VTX-04] re-check: floors named, `floored` helper, stale comments fixed |
| Step 4 | **Done** [PIPE-08] |
| Round only for display | **Done** |
| `scoreBossMatchup` split | **Done** |
| Step 3 | **Open**. Deliberately excluded from that round |
| [VTX-04] re-check | **Open**. Deliberately excluded from that round |

## The goal

Every number and curve in `team-scorer.js` should be one of two things:

* **Something the game does,** such as Mastery adding 20% more procs per point.
* **A named, tagged judgement,** whose shape someone can read and question.

The scorer is not far off this. An audit on 2026-11-24 found the bulk of it principled:

* No unit names are hard-coded.
* There are 138 named constants, most with a tag.
* The unusual curves mostly come from the game: Mastery as a power of 1.2, buildup that
  saturates, disorder surplus on a log curve.
* Cohesion is a weighted geometric mean, which is the right tool for "one bad member drags the
  team down".

The audit also found four places where the code is more complicated than the idea behind it,
plus one piece of stale reasoning. This spec lists them in the order they should be done.

## Why it matters

The engine isn't at risk of collapsing. The risk is that it becomes **opaque**. In the places
below, a change has effects nobody can predict by reading the code, and that is exactly the
"I changed one thing and everything moved" experience after a release. Simplifying these spots
means a retune touches fewer things, and a failure points at one cause instead of several.

## Step 1: the L2 tier credit as a table (no score changes)

**Where:** `scoreInherentQuality`.

**Today:** two parallel `if / else if` ladders, one for carries and one for supports, stunners
and defense. The top rungs are linear formulas such as `(40 - tier*10)` and
`(18 - (tier-1)*6)`, and every rung has its own inline `lenient ? 5 : 10`.

**Why it's a table in disguise:** tiers in `units.json` only take half-step values from 0 to 4,
so the formulas only ever produce nine numbers. For a carry in strict mode (as of 2026-11-24):

| Tier | 0 | 0.5 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5 | 4 |
|----|----|----|----|----|----|----|----|----|----|
| Credit | 40 | 35 | 18 | 15 | −10 | −25 | −65 | −90 | −120 |

Written as a table, the shape can be questioned. For example, is the 17-point drop from tier 0.5
to tier 1 meant, when tier 1 to tier 1.5 drops only 3? Written as formulas, nobody can see it.

**The same block has unnamed numbers** that should become named constants:

* the titled bonus (+15)
* carry rank credit (+12 for S-rank, +10 for limited, −30 or −10 for A-rank)
* stunner rank credit (+6 for S-rank, +5 for limited, −5 for A-rank)
* the wasted-DPS-buff charge (×15)
* the totalize penalty's `deficit × (1 + deficit)` shape

**Change:** one table per role, giving strict and lenient credit for each tier. The rank and
titled numbers become named constants beside it.

**Proof:** no score changes. A `score-dump.mjs` before and after must be byte-identical, and the
regenerated calibration must differ only in `engineFingerprint` and `generated`.

## Step 2: name the floors, fix the stale comments (no score changes)

**Unnamed floors.** Four different floor-and-slope formulas use inline numbers:

| Where | Formula | What it floors |
|----|----|----|
| `computeBuffUtilization` | `0.65 + 0.35 × util` | A buff-carrying DPS's utilization |
| Cohesion, unmet needs | `0.7 + 0.3 × met/total`, then squared, weighted `min(0.5, 0.25 × total)` | How much of a unit's needs are met |
| `countDiametricPairs` | `min(1, 0.4 + 0.1 × (buff + debuff))` | The diametric floor on cohesion |
| `computeTeamworkMultiplier` | `COHESION_FLOOR + (1 − COHESION_FLOOR) × cohesion` | Cohesion itself (already named) |

Name each floor and slope, and tag them. Better still, use one small helper,
`floored(x, floor)`, so every floor reads the same way.

**Stale comments.** The code comments beside both square roots (`scaleImpact` and
`vortexValue`) justify them by "L4 soft-caps the whole layer". That cap was removed (see
[known pitfalls](../notes/known-pitfalls.md)). The [COH-03] doc gives a reason that doesn't depend
on the cap, so `scaleImpact` may still be right, but its comment is wrong. `vortexValue`'s
reasoning ([VTX-04]) should be re-checked against an engine without the cap, not just reworded.

**Proof:** as in step 1, an identical dump and identical anchors. Re-checking [VTX-04] is a
separate measurement and may lead to a real change, which would then follow the normal
predict-and-delta loop.

## Step 3: plot the support-utilization chain before touching it

**Where:** `computeBuffUtilization`, `scoreInherentQuality` and `computeTeamworkMultiplier`.

**Today:** a support's "how much of my kit is landing" figure goes through all of this:

1. A floor and a slope (above).
2. Damped by `scaling.buffs / 3`.
3. Squared, in cohesion.
4. Averaged into the weighted geometric mean.
5. Floored again, by `COHESION_FLOOR`.
6. Multiplied by the structure factor.

The same number also reaches the score by two other paths:

* the L2 quality gate, which squares it again, so a support at 30% utilization keeps about 9%
  of their quality credit
* the mismatched-support override, which demotes the team's structure below half utilization

**The problem:** squaring after a floor partly undoes the floor, and one number feeding three
paths is where effects stop being local. Nobody, including these docs, has written down the
end-to-end curve, from "Astra lands 40% of her kit" to "the team's final score moved by this
much".

**Change:** first measure, without changing anything. Take five or six real support lines
across the archetypes, sweep each support's utilization from 0 to 1 with the rest of the team
held fixed, and plot the final score. Then decide:

* **The curves are close to one simple shape:** replace the chain with that shape, in one place.
* **They aren't:** the plot shows which step is doing the real work, and the other steps are
  candidates for removal.

**Proof:** a prediction written down before the change, then `score-delta.mjs` with zero
exceptions.

## Step 4: one credit share instead of stacked halvings

**Where:** `scoreInherentQuality`.

**Today:**

* A secondary carry's tier credit is ×0.5.
* If it's also reaction-disabled, it's ×0.5 again, for ×0.25 in total.
* Rank credit is halved separately for forced-secondary and for reaction-disabled, but
  deliberately not for a plain secondary (see [known pitfalls](../notes/known-pitfalls.md)).

Each halving has a documented reason. Together they're four flags that each multiply by an
inline 0.5, so reading what one unit actually gets means tracing all four.

**Change:** compute each unit's tier share and rank share once, from its flags, in one small
function with a table of flag to share. Apply the shares in one place.

**Proof:** byte-identical scores if the table reproduces today's products exactly. Any
deliberate change to the shares goes through the predict-and-delta loop on its own.

## Smaller items

* **Round only for display.** `Math.round` is applied to intermediate pieces such as penalties
  and halved rank credit. That adds up to ±0.5 of noise per piece, and it's behind the
  "drifting a rounding step" note in [TWM-02]. Removing it moves scores slightly, so it needs
  calibration regenerated and the ranking suites re-checked. Low priority.
* **Four functions of 330–370 lines:** `scoreBossMatchup`, `scoreMechanicalSynergy`,
  `scoreBaselineAffinity` and `computeBuffUtilization`. Split them along their own
  sub-concerns when next touched, not as a project of its own.

## What stays as it is

These were audited and are principled. Don't simplify them:

* Mastery as a power of 1.2 per point, and buildup saturating (`procRate`, `buildupRate`).
* Disorder surplus on a log curve (`effectiveDisorderSupply`), and its deliberately different
  sibling for the boss-weakness bonus.
* The weighted geometric mean in cohesion ([cohesion](../engine/cohesion.md)).
* Need severity rising with the square of the declared weight ([SCAL-02]).
* The loud `throw` guards, such as the frost threshold that protects rankings TEST 62.

## What this does not fix

* **No ranking flag gets fixed by steps 1, 2 and 4.** They're designed to change no score. Their
  value is that the next retune touches fewer things and is easier to read.
* **Step 3 may change scores,** and might not simplify anything if the plot shows every stage
  matters. That's an acceptable result: the curve would at least be documented.
* **The two square roots stay,** unless the vortex one fails its re-check in step 2.

  Each kind of buff earns a points value in L4. Those values are tuned for ranking, not for
  damage, and they're wildly spread out: a sheer buff on Yixuan earns 81.0, an ATK buff 0.7.
  Cohesion asks a different question, "what share of this support's kit is landing?", and
  weighs each buff by its size to answer it. With the raw points, a sheer support always reads
  as fully landing, and ATK supports swing between 26% and 83%.

  The square roots squash that spread before cohesion uses it. Measured against an element buff,
  sheer goes from 4.5× to 2.1× and ATK from 0.35× to 0.6× ([COH-03]). Vortex values get the
  same treatment: ice from 4.5 to 3.0, electric from 1 to 1.41 ([VTX-04]).

  If buffs were scored as real damage increases ("this ATK buff means 12% more damage"), the
  sizes would already be honest and no squashing would be needed. Making that switch is a much
  larger project, about how buffs combine, and it isn't part of this spec.

## Open questions

* Should the L2 tables live in `team-scorer.js`, or in a data file next to `units.json`? A data
  file would also change the calibration fingerprint. [CONFIRM: location of the tier tables]
* Is the 17-point drop between tier 0.5 and tier 1 for carries intended? Step 1 makes it
  visible, but doesn't change it. [CONFIRM: the carry tier curve]
* Step 3's sample: which support lines best represent each archetype? [CONFIRM: sample teams]

## Related

* [Intent-sized ranking tests](intent-sized-ranking-tests.md). Step 3's measurements are easier to
  judge against band-sized assertions than against strict orderings.
