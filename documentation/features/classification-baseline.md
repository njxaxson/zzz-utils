# FEATURE: Ratings start from a classification baseline; mechanics adjust it

**Status:** idea, not scheduled (owner, 2026-11-29). Written up during SCORE-173. Nothing here is built.

## The problem

Users never see scores. They see a rating (Excellent, Great, Good, OK) and an order. Scores exist only
to produce those two things.

Some of the owner's expectations are not about mechanics at all. They are statements about what
*kind* of matchup something is:

> An on-element T0/T0.5 carry on a boss that rates its archetype neutral or better is an Excellent
> matchup, unless a specific penalizing mechanic says otherwise (Miyabi on Scorched Horizon). (SCORE-173)

That is a classification rule. The engine has no place to state one, so each miss gets fixed by
tuning mechanical weights until the score happens to clear the line:

| Case | Score before | How it was met |
|----|----|----|
| Severian on Typhon | 352 Great | Tier shift to T0 [PIPE-09] |
| Yidhari on Butcher | 337 Great | Rupture no-fuss credit 18 → 50, rupture target 385 → 394 |
| Starlight Billy on Fiend | 340 Great | Same change |
| Claret on Sweeper | 353.0 Great, 0.3 under | Not yet met |
| Kafka on Typhon | 334 Great | Not yet met |

Each fix is defensible, but together they are many mechanical weights tuned to meet one sentence of
classification. Some credits are really classification claims living in L4. The rupture no-fuss credit
[COMP-05] says "a simple, strong kit is strong", which is a statement about absolute strength, not
synergy. Tier in L2 is already an absolute prior, just not labelled as one.

## What mechanics are good at, and what they aren't

| Question | Example | Who should answer it |
|----|----|----|
| How well does this team work together? | Dialyn over Norma for Yixuan | Mechanics, emergently |
| Which of two teams for the same carry is better? | Phoenix/Remielle/Velina over Phoenix/Burnice/Velina | Mechanics |
| What class of matchup is this carry on this boss? | Sigrid on Marionettes is Excellent | Classification |
| Which of two carries is stronger on this boss? | Sigrid handily over Yixuan on Marionettes | Both; today only mechanics plus calibration |

Mechanics measure synergy well, and they are relative by nature. Absolute strength across carries and
archetypes is the part they keep missing, and calibration can only shift a whole archetype at once.

## Two designs

### A. Guarded band floor (small, first)

A rule that raises the **displayed rating**, never the score. Rankings stay fully emergent.

* **Who qualifies:** carries that meet a declared rule, such as the SCORE-173 invariant.
* **Which teams:** only that carry's best team, and teams scoring close to it. A weak team can't borrow a
  strong carry's rating.
* **How close it must be:** the score has to be within a set gap of the band line already. Mechanics must
  have nearly earned it, so you can't throw spaghetti at the wall.
* **Opt-out:** a penalizing rule, such as [SHILL-04] for Miyabi on Horizon, takes the carry out of the
  floor explicitly.

The known cost is an inversion. A floored team can show Excellent while ranking below a team that shows
Great. That can only happen inside the gap, so the gap size is the policy decision.

Against today's leftovers:

* **Claret on Sweeper (0.3 under):** a clear floor case.
* **Kafka on Typhon (19 under):** probably too far under. Her gap is real undercredit of disorder
  teams against vortex teams, and that deserves a mechanical fix whatever the rating says.

### B. Classification baseline, mechanics as the adjustment (larger)

Turn the model around. Each (carry, boss) pair gets an **expected band** from classification inputs:

* the carry's capability tier (scoring tier, [PIPE-09]);
* on-element, neutral or off-element;
* the boss's rating for its archetype;
* explicit penalizing rules.

Mechanics then say how far a particular team moves from that baseline:

* **Up a step:** an exceptional team (Promeia/Remielle/Vivian on Horizon).
* **Down a step or more:** a poor team for this carry, or one that fails a fit check.
* **Within band:** most teams; mechanics decide the order inside the band.

Ordering stays emergent within and across bands. Classification sets where a carry starts, and
mechanics can't drag a well-built team for a classified-Excellent carry down to Good, or lift spaghetti
up to Excellent.

## What it would and wouldn't replace

**Could move here:**

* the band-clearing part of the rupture no-fuss credit [COMP-05] and the conventional-fit credit [COMP-01];
* tier shifts made only to clear a band line (Severian [PIPE-09]);
* future one-off tunings whose only target is a band line.

**Stays mechanical:**

* **Orderings between carries:** Sigrid over Yixuan on Marionettes, Phoenix over Sunbringer on Pompey.
  A floor can't produce an order, so these still need mechanics or calibration.
* **Element and boss-rating factors** ([ELEM-01], [SHILL-01]). The game multiplies damage by them, so
  they are mechanics, not classification.
* **Team construction:** who pairs with whom, fit, cohesion.

## Risks

* **Inflating bad teams that contain a good carry.** This is the main risk. The "close to the carry's best"
  and "within the gap" guards exist for it, and B needs an equivalent synergy threshold.
* **Display inversions** (design A). These are bounded by the gap, but visible on a board.
* **Rule creep.** Every classification rule is a hand-written exception to emergence. Rules need the same
  bar as data: a game reason, written down, with a test.
* **B is a rebuild.** Bands would be re-derived, every ladder test re-checked, and a full owner walk
  needed. Don't start it until A has proved that classification rules carry real weight.

## Suggested path

1. **Prototype A, ratings only,** with the SCORE-173 invariant as the single rule. Claret on Sweeper is
   the first case, and the gap size the first decision.
2. **Count what it holds.** Note how many cases the floor absorbs over the next rounds.
3. **Decide on B.** If the floor keeps absorbing cases, that is the evidence for B. If it rarely fires,
   stop at A.

## Open questions

* [CONFIRM: owner, gap size for design A, in points or band fractions]
* [CONFIRM: owner, does the floor apply to the carry's best team only, or to every team within N of it]
* [CONFIRM: owner, should a floored rating be marked in the UI, or look identical]
