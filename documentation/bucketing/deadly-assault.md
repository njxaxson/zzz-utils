# Deadly Assault Allocation

Deadly Assault asks for three teams against three bosses with **no unit used twice**. That is a
different problem from scoring one team, and the difference is scarcity.

## Marginal value, not absolute score

`scoreTeamForBoss` is a pure function of one team and one boss, so it cannot see that a unit is
scarce. What matters in an allocation is a unit's **marginal** value: how much better the best
team containing it is than the best team without it, *for that boss*.

> A unit belongs to the boss where its **marginal** value is highest, which is generally **not**
> the boss where its team scores highest.

Maximising the sum of the three team scores gets this right automatically. The failure mode is
anything that lets a per-boss preference override the total.

Dialyn is the standing example: the best stunner for several carries at once, so hoarding her
for the boss where her team scores highest can starve a team that needs her far more. See
[stunless](../archetypes/stunless.md) for the case where that bites hardest.

## Two mechanics guard this

### Highest calibrated total first

`findExclusiveCombinations` orders allocations by **total calibrated score**, highest first.
Calibration puts every archetype on one scale, so totals compare directly across bosses
([BUCK-03]). The "Diverse" view (`dps-buckets.js`) ranks the same way.

### Rank bands

Each boss's teams are ranked as **epsilon-banded equivalence classes**, not by raw list index:
teams scoring within a band of each other share a rank. The rank is shown in CLI output, and the
priority built from it (`maxRank * 100 + rankSum`) breaks only **exact** total ties [BUCK-03].

The band is ratio-based with an absolute floor (constants in `team-builder.js`), so it keeps its
meaning as scores drift upward and on low-scoring matchups. **Its width is derived from a real
case** where giving up a contended unit ought to be free: that gap must fit inside one band
[BUCK-01]. It operates on the **calibrated** scale, so regenerating
[calibration](../engine/calibration.md) can change what it means; re-check the case, not just
the tests.

### Scorer parity for genuinely equal archetypes

Banding only absorbs *noise*. If two teams the game treats as equivalent score tens of points
apart, that is a **scoring error**, and the fix belongs in the scorer. The
[stunless stun-shill credit](../archetypes/stunless.md#the-stun-shill-boss-interaction) is
exactly this case.

## A trap worth recording

**Discounting a shared need does not help reallocate the unit that supplies it.** Dialyn's
ultimates feed both YSG and Yixuan, so cheapening the ultimates need lowers her value on both
bosses at once.

> Reallocation comes from raising the alternative, not from cheapening the contended resource.

## Custom plans (pins)

The Deadly Assault page lets a player propose teams per boss. The solver takes this as
`pinsByBoss` (`{ bossName: unitId[] }`), a filter on a boss's candidate teams, not a second
allocation path:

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
  strict scoring rejects gets lenient scoring ([LEN-01], [LEN-02] in
  [element-resistance](../engine/element-resistance.md)). A team nothing can score even
  leniently, such as one with no DPS, is kept at 0 and flagged `unscorable` so the page can say so.
* The unit pool is the owned roster plus any pinned agent, so an unowned agent works only where
  the player pinned them.
* With no pins every path is the unpinned one; plan TEST 3 pins that.
* A pinned solve never returns nothing: if even the lenient retry finds no non-overlapping
  triple, one allocation is built boss by boss, most-pinned first.

## Related

* [DPS bucketing](../engine/reading-scores.md#dps-bucketing) — the diversity view that sits
  downstream of allocation.
* `test-bucketing.mjs` — guards marginal value and rank bands; see
  [the verification loop](../tooling/verification-loop.md). Contended units each get one test
  of roster variants, with at least one variant that sends the unit the other way: Dialyn (TEST
  1), Remielle (2), Sunna (3), and the Velina/Remielle duo across three carries (4).
* `test-plan.mjs` — the custom plan: pins and fixed teams through the solver, plan validation,
  and the share-link encoding.

## Code notes

### [BUCK-01] Why the rank band is 0.02 with a floor of 5

`RANK_BAND_RATIO` and `RANK_BAND_FLOOR` in `team-builder.js` decide when two teams count as
equally good, on the **calibrated** scale.

**The governing case: Norma against Dialyn beside Starlight Billy/Lucia on Thrall & Sobek**
(rankings TEST 61, bucketing TEST 8). Owner ruling: the two stunners are interchangeable for
Starlight Billy, a sidegrade rather than a ranking, so the gap between
`Norma / Starlight Billy / Lucia` and `Dialyn / Starlight Billy / Lucia` (about 1.9%) **has to
fall inside one band**; the ratio rounds up to **0.02**. The floor of 5 stops a low-scoring
matchup from getting a hair-thin band. The second case, Dialyn/YSG/Sunna against YSG/Zhao/Sunna
on Thrall, needs only about 0.011.

Since allocations are ordered by total [BUCK-03], the band only labels ranks and breaks exact
ties. Tests that assert "more than one band apart" (rankings TESTs 90 and 93) depend on it.
**If this ever needs re-tuning, re-check both pairs above** — bucketing TEST 5 asserts the shape
of the band, not these cases.

### [BUCK-04] The search is exact: the best K allocations, from every team on every list

`findExclusiveCombinations` returns the best `COMBINATION_TOP_K` (**100**) allocations by total.
The page shows 25; the CLI filters after solving, so it keeps headroom.

**How.** The three lists are walked best-first in three nested loops, keeping a scoreboard of the
best K plans found so far. Each loop stops as soon as even the best teams still ahead of it cannot
beat the scoreboard's worst entry, because every later team on that list scores no higher (A's
next 355 + B's best 350 + C's best 300 = 1,005 cannot beat a full scoreboard whose worst is
1,010). The answer equals checking every triple (verified by brute force on every contention
roster), so an empty result means no legal plan exists.

**Do not reintroduce a top-N cut per boss.** It makes any plan that needs a boss's (N+1)th team
impossible, and the plan the solver exists to find is often exactly that: the best team *without*
the contended unit. Count depth is not a quality guard: a long list's 25th team can be near-tied
with its 1st, a short list's 13th far past prime. If proposals ever need a floor, make it a
quality floor (bands under the boss's best, or a minimum rating), applied before the search.

**Cost.** A few ms on full rosters (thousands of viable teams per boss). Pinned by bucketing
TEST 10, synthetic: the best plan needs boss A's 25th line.

### [BUCK-03] Why allocations are ordered by total, not by rank

Calibration puts every archetype on one scale, so the total is the right objective. Rejected:
sorting by `priority = maxRank * 100 + rankSum` (a minimax over per-boss rank bands, total only as
a tiebreak), because one rank step only a few points wide can outweigh a large total advantage and
send a contended unit (Sunna between Ye Shunguang and Cissia) to the wrong carry.

Known trade-off: near-equal totals are separated by small differences. Bucketing tests use
rosters with clearer margins, and every contention part checks that the top combination is the
highest total.

## Retired tags

### [BUCK-02] Superseded by [BUCK-04]: a pinned solve no longer widens a cut

The exact search [BUCK-04] has no cut to widen, so an empty pinned result means no legal plan
exists and there is no retry.
