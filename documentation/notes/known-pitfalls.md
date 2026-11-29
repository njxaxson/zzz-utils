# Known pitfalls

Traps someone working on **today's** engine could still walk into, each with the concrete case
attached so you can recognise a repeat. Traps that belonged to designs which no longer exist have
been retired. Git has them, and the principle they taught is in
[guiding principles](guiding-principles.md).

---

# Wrong diagnoses

## A symptom stated as an equality invites the wrong repair

The disorder defect first showed up as "`scaling.disorders` of 2 and 3 pay identically". That
framing invites making a 3 out-earn a 2, which is indefensible: a need of 3 against a supply of 2
*should* suffer. Measuring one consumer across a supply gradient showed the real defect at once.
Every disorder-generating team was paid 28.0, because supply was a hardcoded constant.
**When a symptom is an equality, check which variable should have been varying.** Often it's
neither of the two named, but something they silently share.

## A crushed label usually means a wrong raw score, not a wrong anchor

Miyabi/Astra/Yuzuha on Bringer read **OK**, and the obvious story was that Velina/Remielle teams
inflate the anomaly anchor. Measured, it was false: excluding every Velina/Remielle team moved the
anchor by under 2 points. Reaching Excellent would have needed an anomaly anchor below attack's.
The defect was visible in one trace line, `L4 element: Miyabi off-element` on an `ice:frost`
boss ([WEAK-01] was half-wired). **No anchor rule fixes a wrong raw score. Trace the team on that
boss before touching calibration.**

---

# Levers measured and rejected

## Calibration: don't anchor on each archetype's global ceiling

Dividing each archetype by its own best score **suppressed anomaly on exactly the bosses that
favour it**. Most anomaly ceilings come from anomaly-shill bosses, so the boss's favouritism
turned into a penalty. Excluding only the extreme shill wasn't enough. The rule that works
excludes any team containing a `favored` unit ([calibration](../engine/calibration.md#how-the-anchor-is-chosen)).

Also rejected: a piecewise curve fitted on the neutral boss (it extrapolates exactly where it
matters, and produced 931 on a 400 scale) and a per-archetype power curve (it over-rated weak
rupture teams by 48%). Anchoring on pre-cap scores, back when the cap existed, moved anomaly the
*opposite* way to the argument for it. **A correct argument about a distortion doesn't tell you
the sign of the correction.** Read both tables.

## The L4 soft cap is gone — do not reintroduce it, in any scope

Read this before proposing anything shaped like a compression curve. The cap's fixed asymptote
made each new mechanic worth less on arrival (Phoenix: raising her signature buff by a third
bought 1.5 points), and it buried mispricings instead of surfacing them. Removing it immediately
exposed Astra losing to Soukaku through a bad pseudo-role promotion ([PRED-02]). A cap scoped
to supportless teams was rejected outright: **wrong mechanism, not wrong scope.** The supportless
judgement lives in [PIPE-02].

**Absolute score ceilings in tests are the standing hazard.** Any engine change that lifts scores
breaks an upper bound that pins nothing. Floors are safe; convert a ceiling to an ordering plus a
floor when it bites.

## Don't halve sub-DPS rank, and don't un-halve the sub-DPS tier

Vivian reads `T1 → +9 (subdps ×0.5)` but banks full S-rank credit. Closing that lowers *every*
Vivian team uniformly, and the ladder interleaves them: some must stay above certain Nangong teams
while others drop below. **A uniform lever can't change the relative order of an interleaved
ladder.** It broke four rungs. The mirror move (un-halving) is the deferred high-priority issue.
The *other* halving, for a forced secondary carry, is a real role-collision charge. Don't
conflate the two.

## The sole-carry bonus is usually a red herring

It was the real cause in three orderings, which is why it keeps getting blamed. Owner: "on many
previous occasions you assigned it to on-field status and it turned out to be a red herring."
Check the arithmetic before blaming it ([PIPE-01]).

## A penalty on a niche key fires constantly and means nothing

Before adding a charge keyed on "no consumer scales for X", count how many units scale for X at
all. A provision-whiff charge written over every need key fired on about 97% of teams for
`veils`, which almost nobody declares. It couldn't tell "a broadly wanted provision this carry
can't use" from "a provision nobody wants". It's now scoped to ultimates, where declaring a weak
ultimate is an explicit statement.

---

# Predictions that failed, and what they caught

## A new structure tier slipped past an identity check and sent teams UP

A new no-stunner tier was predicted to move teams only down. It sent **574 up**, because a
support-fit override read `structureScore === STRUCTURE.CONVENTIONAL_BONUS` and the new tier sat
between conventional and unconventional-viable, so an ill-fitting support escaped the downgrade.
**Adding a structure tier is never local.** Grep every `=== STRUCTURE.X` comparison first, and
prefer comparing factors.

## `w(true)` is 1, not 3

A convex severity curve was keyed off the coerced weight of a need. Anton's
`scaling['quick-assists']: true` coerces to **1**, so the documented "this unit depends on
this" read as the weakest need: **800 exceptions, all Anton**. The fix reads the declared value
(`true` gets full severity, and only numbers are graded). The inconsistency with the weight
convention is accepted.

## Predicting by tag when the code reads roles

| change | predicted | actual exceptions |
|----|----|----|
| route support-playing units to the support cohesion branch | Remielle, Orphie, Cissia | **225, all Soukaku**: support-*tagged* with an anomaly pseudo-role |
| remove the off-element stunner penalty | the 12 stun-tagged units | **1,456, all Caesar**: a pseudo-stunner |

It happened twice more inside checkers. A script counted Cissia's *conditional* support role as
unconditional (882 false exceptions). A sweep classified "supportless" by raw tags and reported
93 inversions where the true count was 30. **When a gate reads effective roles, enumerate the
same way and check both directions. Ask the engine, not the tags.**

---

# Tooling and method traps

## Confirming engine output is much weaker evidence than an independent spec

The Evelyn stunner ladder was "100% correct" when the owner was shown the engine's output, then
reversed against player statistics. Recognising output isn't checking it. Ask for the ordering
*before* showing scores. The cohesion fixture marks entries `stated` or `confirmed` for this
reason. Numbers written into notes go stale silently the same way: re-measure before you quote one.

## A boundary drawn from a disputed classification is a false constraint

`Trigger/SAnby/Cissia` was used to bound the supportless factor and squeezed it into a **0.017
window**. It looked tight and convincing, and it was an artefact: Cissia's support role wasn't
resolving at the time. **When a window comes out that narrow, suspect the data point before you
believe the window.**

## A test that cannot fail proves nothing

* An ultimate test compared Evelyn to Ellen, who differ by about 90 points for unrelated reasons,
  and passed with the mechanism collapsed. It now compares Evelyn to a clone with one field stripped.
* A disorder test written as a supply gradient passed against the unfixed engine, because a
  separate channel produced the same order. It now clones a unit onto a second element.
* "Miyabi leads the Vivian ladder by more than one rank band" held at a margin of 89.6 against
  a band of 5.3. Stripping her proc declaration moved her only 5.1, so the band was never the
  thing being tested.

**When a margin is an order of magnitude past its threshold, the threshold isn't being tested.**
Find the comparison that sits near a real boundary, and mutation-check every new test.

## A test asserting a constant's VALUE pins the constant, not the mechanism

Mechanics TEST 32 proves a conjunctive group pays only when every unit is present. It asserted
`L5 >= 55`, so re-deriving the bonus to 45 turned it red with no change to the gating. A mechanism
test asserts the **shape** (paid vs not, ordered vs not). Magnitude belongs in a rankings test
about sizing. If re-deriving a constant *should* break the test, it belongs in rankings.

## Growing a ladder test can silently delete its coverage

* **A non-viable chain member voids the whole boss.** The ladder loop skips a boss if any rung
  scores ≤ 0. Adding Grace (disqualified on Girtablullu for her evasive assist) would have stopped
  every other rung being tested there, while the test still passed on the other boss. A
  conditionally non-viable unit gets its own boss-conditional rung with its own vacuity count.
* **An "every" quantifier expires when its set grows.** "Miyabi/Remielle/Vivian sits below every
  Remielle/Velina team" became, after the ladder was extended, a demand that Miyabi/Remielle/Velina
  outrank it, which is the opposite of the wasted-vortex rule. **When you extend a list, re-read
  every assertion that quantifies over it.**

## Remielle's number-two rung is decided by noise, not by any constant

`Miyabi/Remielle/Vivian` as Miyabi's #2 (rankings TEST 82) holds by under a point across the
whole range of `ANOMALY_SUPPLY_PRESENCE`. **A passing TEST 82 is not evidence that the constant
is right.** The structural cause is that Remielle's Luminize rebound fires off her own meter, but
burst is only paid inside a stun window, so on that stunless team her biggest hit scores nothing.
Don't chase the rung with the constant. A real fix is architectural: price burst that isn't
window-gated outside the stun channel.

## A pull-engine verdict isn't a scorer verdict

A data change was once rejected because "it doesn't move the recommendation and lifts a team by
80 in the scorer". Both halves were true, and the 80 points were exactly the effect wanted.
Measure both engines separately and rule on each.

## Boss `favored` and `shillIntensity` can mask a structural verdict

`favored` is additive and lands before the multiplier, while the no-support demotion multiplies.
+22 of favored survives a 0.80 demotion as +17.6, which is enough to lift a supportless team over
a supported one. That's by design, and it's why those fields are changed deliberately rather
than reached for to move one row.

## An armorer no-fuss credit can't move Sunbringer without moving Claret

Tried 2026-11-26 (SCORE-174): lower armorer's calibration target so Phoenix leads Sunbringer on Pompey, and
pay a conventional-fit credit to need-free armorers so Claret (a thin kit) keeps her placements. There are
only two armorers, on one factor, so the credit is the only thing separating them:

* Phoenix ahead on Pompey needs armorer's target under about 382.
* Claret Excellent on UCC and Defiler (rankings TEST 115) then needs a credit of 26 or more.
* Sunbringer "clear and away" ahead of Claret where they're on equal footing (owner; rankings TEST 103
  pins her #1 on Kusarikku) needs it under about 5. Before any credit she led by 29 raw there.

No pair satisfies all three, and the owner's Sunbringer ruling decides it. Reverted. The Pompey gap is
Phoenix under-credited on a neutral boss, which belongs with SCORE-173.
