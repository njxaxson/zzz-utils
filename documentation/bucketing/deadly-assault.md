# Deadly Assault Allocation

Deadly Assault asks for three teams against three bosses with **no unit used twice**. That is a
different problem from scoring one team, and the difference is scarcity.

## Marginal value, not absolute score

`scoreTeamForBoss` is a pure function of one team and one boss, so it cannot see that a unit is
scarce.

The property that matters in an allocation is a unit's **marginal** value: how much better the
best team containing it is than the best team without it, *for that boss*.

> A unit belongs to the boss where its **marginal** value is highest, which is generally **not**
> the boss where its team scores highest.

Maximising the sum of the three team scores gets this right automatically. The failure mode is
anything that lets a per-boss preference override the total.

Dialyn is the standing example. She is the best stunner for several carries at once, and
hoarding her for the boss where her team scores highest can starve a team that needs her far
more. See [stunless](../archetypes/stunless.md) for the case where that bites hardest.

## Two mechanics guard this

### Highest calibrated total first

`findExclusiveCombinations` orders allocations by **total calibrated score**, highest first.
Calibration puts every archetype on one scale, so totals compare directly across bosses
([BUCK-03]). The "Diverse" view (`dps-buckets.js`) already ranked this way.

### Rank bands

Each boss's teams are ranked as **epsilon-banded equivalence classes**, not by raw list index.
Teams scoring within a band of each other share a rank. The rank is shown in CLI output, and the
priority built from it (`maxRank * 100 + rankSum`) breaks **exact** total ties. It no longer
decides an allocation: before [BUCK-03] it did, and a single extra rank step outranked any
total-score advantage.

The band is ratio-based with an absolute floor, so it keeps its meaning as scores drift upward
across patches and stays meaningful on low-scoring matchups. The constants live in
`team-builder.js`.

**The band width is derived from a real allocation, not chosen in the abstract.** Re-derive it
the same way if it ever moves:


1. Find the case where the best team on a boss and the best team *without the contended unit*
   are close enough that giving the unit up ought to be free.
2. Make sure that gap fits inside one band.

Widen it past that and genuinely different teams start sharing a rank. Narrow it and the solver
refuses to release a unit it should.

The band operates on the **calibrated** scale, so regenerating
[calibration](../engine/calibration.md) can change what it means. Re-check the case, not just
the tests.

### Scorer parity for genuinely equal archetypes

Banding only absorbs *noise*.

If two teams the game treats as equivalent score tens of points apart, that is a **scoring
error**, and no allocation tolerance can paper over it. The fix belongs in the scorer. The
[stunless stun-shill credit](../archetypes/stunless.md#the-stun-shill-boss-interaction) is
exactly this case.

## A trap worth recording

**Discounting a shared need does not help reallocate the unit that supplies it.**

Dialyn's ultimates feed both YSG and Yixuan, so cheapening the ultimates need lowers her value
on both bosses at once.

There used to be a second half to this trap: the L4 soft cap damped reductions harder on the team
sitting deeper into the cap, so a discount could shrink the *wrong* marginal faster and move the
allocation the wrong way. **That half is gone with the cap** — L4 is no longer compressed, so a
reduction is worth the same wherever it lands. The first half stands on its own.

> Reallocation comes from raising the alternative, not from cheapening the contended resource.

## Custom plans (pins)

The Deadly Assault page lets a player propose teams per boss.
The solver takes this as `pinsByBoss` (`{ bossName: unitId[] }`). It is a filter on a boss's
candidate teams, not a second allocation path:

| Pins on a boss | Candidate teams |
|----|----|
| none | every legal team that avoids units pinned to *other* bosses |
| 1-2 | legal teams holding the pins; if none exist, every completion from the unit pool (join legality ignored) |
| 3 | exactly that team, legal or not |

* Callers get candidates from `getCandidateTeamsForBoss` and score **only those**, so a pin cuts
  scoring work as well as search work. `solveDeadlyAssault` re-applies the same filter in its
  lenient retry so a pin can never be dropped.
* An agent pinned to one boss is barred from every other boss. The same agent pinned twice is an
  input error the page rejects (`getPlanProblems`); the solver assumes it has not happened.
* A pinned team is judged as it stands. An illegal join is scored, not refused, and a pinned team
  strict scoring rejects gets lenient scoring (which no longer disqualifies a stunnerless
  team on a stun-shill boss, or a team one defensive assist short: [LEN-01], [LEN-02] in
  [element-resistance](../engine/element-resistance.md)). A team nothing can
  score even leniently, such as one with no DPS, is kept at 0 and flagged `unscorable` so the
  page can say so.
* The unit pool is the owned roster plus any pinned agent, so an unowned agent works only where
  the player pinned them.
* With no pins every path is the original one. CLI output was byte-identical before and after the
  change; plan TEST 3 pins that.
* A pinned solve never returns nothing: if even the lenient retry finds no non-overlapping
  triple, one allocation is built boss by boss, most-pinned first.

## Related

* [DPS bucketing](../engine/reading-scores.md#dps-bucketing) — the diversity view that sits
  downstream of allocation.
* `test-bucketing.mjs` — the suite that guards marginal value and rank bands. It once caught a
  structural change that had inverted an allocation. See
  [the verification loop](../tooling/verification-loop.md). Contended units each get one test
  of roster variants, with at least one variant that sends the unit the other way: Dialyn (TEST
  1), Remielle (2), Sunna (3), and the Velina/Remielle duo across three carries (4).
* `test-plan.mjs` — the custom plan: pins and fixed teams through the solver, plan validation,
  and the share-link encoding.

## Code notes

### [BUCK-01] Why the rank band is 0.011 with a floor of 4.5

`RANK_BAND_RATIO` and `RANK_BAND_FLOOR` in `team-builder.js` decide when two teams count as
equally good for allocation. Both were derived from one real case on the **calibrated** scale,
not picked in the abstract.

On Thrall & Sobek:

| Team | Calibrated | Note |
|----|----|----|
| `Dialyn / Ye Shunguang / Sunna` | 409.4 | The #1 allocation |
| `Ye Shunguang / Zhao / Sunna` | 405.2 | Best line that frees Dialyn for another boss |

The 4.2-point gap **has to fall inside one band**. If it does not, the solver refuses to give
Dialyn up even when the total allocation across all three bosses would be better — and Dialyn is
exactly the unit other bosses compete for.

`0.011 x 409.4 = 4.50`, which is the smallest ratio that clears 4.2 at this score. The floor of
4.5 matches it, so a low-scoring matchup does not get a disproportionately wide band. It was 5,
tuned against the older 0.02 ratio.

Since [BUCK-03] this matters far less: allocations are ordered by total, so the band only labels
ranks and breaks exact ties. It mattered when `priority` (which weights `maxRank` by 100) decided
the order, because noise that opened a rank step could evict a strictly better allocation.

**If this ever needs re-tuning, re-check this exact Thrall pair** — bucketing TEST 5 asserts the
shape of the band, not this case, so it will stay green while the behaviour it protects has
drifted.

### [BUCK-02] Why a pinned solve widens the top-N cut only when it finds nothing

`findExclusiveCombinations` keeps the top 20 teams per boss. A pinned boss has far fewer
distinct teams, and its best ones tend to share the same strong support, so all three lists can
overlap on one agent and leave no non-overlapping triple at all. The first search therefore uses
the normal cut; only an empty result retries at `PINNED_TOP_N` (60).

Widening up front was measured and rejected: with a single pin it built 132,619 combinations
instead of 4,221 for the same answer. Widening is a rescue, not a default.

### [BUCK-03] Why allocations are ordered by total, not by rank

Combinations used to sort by `priority = maxRank * 100 + rankSum`: a minimax over per-boss rank
bands, with total score only as a tiebreak. That made sense when raw scores could not be compared
across archetypes, especially on anomaly-shill bosses, so only per-boss ordinals were safe to
compare. Calibration has since put every archetype on one scale (owner, 2026-11-04), so the
total is the right objective and the ordinal sort only got in its way.

What it cost, measured on calibrated scores (SCORE-153): with Sunna contended between Ye Shunguang
and Cissia, 36 of 41 rosters put a combination first that was up to 217 points below the best
total, and 30 of those sent Sunna to the wrong carry. A rank step only 7 points wide was enough
to cost 30-plus points of total.

Known trade-off: near-equal totals are now separated by small differences. Three Remielle rosters
flipped on gaps under 7 points. Bucketing tests use rosters with clearer margins, and every
contention part checks that the top combination is the highest total.
