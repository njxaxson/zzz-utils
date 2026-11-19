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

### [BUCK-01] Why the rank band is 0.02 with a floor of 5

`RANK_BAND_RATIO` and `RANK_BAND_FLOOR` in `team-builder.js` decide when two teams count as
equally good. Both come from real cases on the **calibrated** scale, not from the abstract.

**The governing case (owner, 2026-11-18): Norma against Dialyn beside Starlight Billy/Lucia on
Thrall & Sobek** (rankings TEST 61, bucketing TEST 8).

| Team | Calibrated |
|----|----|
| `Norma / Starlight Billy / Lucia` | 372.2 |
| `Dialyn / Starlight Billy / Lucia` | 365.1 |

The 7.1-point gap is a sidegrade, not a ranking: the owner treats the two stunners as
interchangeable for Starlight Billy, so it **has to fall inside one band**. `7.1 / 372.2 = 0.0191`,
so the ratio rounds up to **0.02**. The floor of 5 is the value that was paired with 0.02 before,
and stops a low-scoring matchup from getting a hair-thin band.

**The original case still holds.** Dialyn/YSG/Sunna against YSG/Zhao/Sunna on Thrall (409.4
against 405.2 when it was measured) needed only 0.011, and fits comfortably inside 0.02.

**What it changes.** Since [BUCK-03] allocations are ordered by total, so the band only labels
ranks and breaks exact ties: no allocation changed, and every suite result was identical at 0.011,
0.02 and 0.025. The visible effect is the rank labels: each boss's top 20 went from about 7–11 bands
to 5–9. Tests that assert "more than one band apart" (rankings TESTs 90 and 93) got stricter and
still pass at 0.025.

History: 0.02 / 5 originally, narrowed to 0.011 / 4.5 from the YSG pair when rank priority still
decided allocations, widened back on 2026-11-18. **If this ever needs re-tuning, re-check both pairs
above** — bucketing TEST 5 asserts the shape of the band, not these cases.

### [BUCK-02] Superseded by [BUCK-04]: a pinned solve no longer widens a cut

There is no cut to widen. Until 2026-11-19 the search kept each boss's top 20 teams, and a pinned
solve that found nothing retried at 60 (`PINNED_TOP_N`): pinned lists are short and share their
best supports, so a top-20 cut could leave no non-overlapping triple. With the exact search an
empty result means no legal plan exists, so the retry was removed.

### [BUCK-04] The search is exact: the best K allocations, from every team on every list

`findExclusiveCombinations` returns the best `COMBINATION_TOP_K` (**100**) allocations by total.
The page shows 25; the CLI filters after solving, so it keeps headroom.

**How.** The three lists are walked best-first in three nested loops, keeping a scoreboard of the
best K plans found so far. Each loop stops as soon as even the best teams still ahead of it cannot
beat the scoreboard's worst entry, because every later team on that list scores no higher. Example:
boss A's next team scores 355, boss B's best is 350 and boss C's best is 300, so nothing built on
that A team can total more than 1,005. If the scoreboard is full and its worst plan totals 1,010,
the outer loop stops there. Nothing that could make the top K is skipped, so the answer equals
checking every triple (verified against a brute-force check on every contention roster).

**Why it replaced the top-20 cut (SCORE-159).** The cut made any plan that needs a boss's 21st
team or lower impossible to build, and the plan the solver exists to find is often exactly that:
the best team *without* the contended unit. On bucketing TEST 4's Lycaon roster the cut returned a
plan 34.5 points worse, with Aria stranded beside Nicole 24.8 bands under Discordant's best. Count
depth is not a quality guard: a long list's 25th team can be near-tied with its 1st, a short list's
13th can be far past prime. If proposals ever need a floor, it should be a quality floor (bands
under the boss's best, or a minimum rating), applied to the lists before the search.

**Cost.** 3–5 ms on full rosters (1,000–7,900 viable teams per boss), against 2–6 ms for the cut.
Pinned by bucketing TEST 10, synthetic: the best plan needs boss A's 25th line.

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
