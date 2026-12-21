# FEATURE: Intent-sized tests, split by what each test claims

**Status:** proposed (owner). Layout chosen: one suite per kind of claim. Covers the rankings and
mechanics runners. Test tooling only; no engine or data change. Nothing is built.

Four changes to the test runners that belong together:

* **Part A:** every ranking assertion says *how big* a difference it means, not only which way it
  points.
* **Part B:** the single rankings file is split into five suites, one per kind of claim a test
  makes: partner ladders, carry ladders, boss design, team-shape rules and unit viability.
* **Part C:** `test-cohesion.mjs` and `cohesion-fixture.json` are folded into the `partners` suite
  and deleted.
* **Part D:** `test-mechanics.mjs` is split the same way, one suite per engine concept, on the same
  shared harness.

`test-recommendations.mjs` is out of scope for now (owner): it waits one release after its last
round of fixes, so a failure there keeps meaning only "the engine regressed". It then gets the
same treatment on `lib/test-harness.js`, with its scenario tables (TESTs 69 to 71 and their
helpers) as one suite.

Part B is the natural moment to do Part A, because every test gets touched anyway. Part A does not
depend on Part B and can start first.

## The problem

### 1. The tests can't tell a regression from a wobble

Almost every assertion in `test-rankings.mjs` is one of two kinds. TEST 3 shows both:

```javascript
assert(tOrphie >= 315, ...);         // raw floor
assert(tOrphie > tCissia, ...);      // strict order, any margin
```

Only a handful of asserts use `rankBandEpsilon`, the band the results page already uses to group
near-equal teams.

| Kind | Breaks when | What it actually means |
|----|----|----|
| Raw floor (`>= 315`) | A retune shifts every score | Nothing. The ordering we care about may be untouched |
| Strict order (`a > b`) | A new unit or a weight change moves one team by a point or two | Usually nothing, if the two teams were close to begin with |
| Either | A real regression | Something |

The suite reports all three rows the same way, as `FAIL`. Sorting real failures from noise is
most of the work after a release.

The owner's own expectations are already sized. From the
[top-teams review](../../matchups/top-teams-review.md):

| Expectation as the owner wrote it | What a test would need to say |
|----|----|
| Phoenix and Sunbringer "clear frontrunners over Evelyn" (Pompey) | Phoenix ahead of Evelyn by at least one band |
| Banyue "comparable to Evelyn" (Pompey) | Banyue within one band of Evelyn |
| Sunbringer and YSG "should at least share a band" (Priest) | Same band |
| Soldier 11 ahead of YSG is "glaring" (Pompey) | YSG not behind Soldier 11 |

None of those can be written as `>` or `>=` without losing what was meant.

### 2. One file holds everything

`test-rankings.mjs` holds 119 tests in one process and one output stream. A failure gives no hint
of what kind of claim broke, and there is no way to run "just the stunner ladders" short of listing
test numbers by hand.

## Part A: an assertion vocabulary

A small set of helpers in `lib/ranking-asserts.js`. Each one names an intent. All widths are
measured in bands from `rankBandEpsilon`, so the tests and the results page agree on what "the
same band" means.

| Helper | Passes when | Use it for |
|----|----|----|
| `clearlyAbove(a, b, { bands = 1 })` | `a` is at least `bands` bands over `b` | "Clear frontrunner", "should beat" |
| `notBehind(a, b, { bands = 0.5 })` | `a` is no more than `bands` bands under `b` | "Should not lose to" |
| `sameBand(a, b)` | `a` and `b` are within one band | "Comparable", "should share a band" |
| `edges(a, b)` | `a > b` and within one band of it | "Slightly ahead". Fragile by design; say why |
| `nearBest(team, boss, { bands })` | `team` is within `bands` bands of that boss's best team | Replaces most raw floors |
| `farBelowBest(team, boss, { bands })` | `team` is at least `bands` bands under the boss's best | "Useless here", anti-synergy |
| `ladder(boss, steps)` | Each step is `notBehind` the next, ties are `sameBand` | Partner and carry ladders |

`ladder` takes steps best first, ties grouped, one step per line. The
[tier-list ladders](../ux/ladders.md) are a reference when writing these, never their source.

### Rules that go with the helpers

* **Absolute numbers stay only where they mean something absolute.** Viability (`score > 0`) and
  strength ratings ("rates Good+") are fixed scales. Everything else becomes relative to another
  team or to the boss's best.
* **Comparing across archetypes uses calibrated scores.** The helpers read each team's archetype
  with `getTeamArchetype` and **throw** if asked to compare raw scores across archetypes.
* **A failure explains itself.** A failing helper prints the gap in bands and, for a two-team
  comparison, the layer-by-layer breakdown of both teams side by side, reusing what
  `matchups.js --debug` already produces.

### Which helper each suite leans on

| Suite | Main helpers | Absolute checks that stay |
|----|----|----|
| `partners` | `ladder`, `notBehind`, `sameBand` | none |
| `carries` | `ladder`, `sameBand`, `clearlyAbove` on calibrated scores | none |
| `bosses` | `nearBest`, `farBelowBest`, `clearlyAbove` | DQ (`<= 0`) |
| `team-shape` | `farBelowBest`, `notBehind` | DQ, legality |
| `units` | `nearBest` | strength ratings |

## Part B: one suite per kind of claim

### The five suites

| Suite | The question every test in it answers |
|----|----|
| `partners` | Beside carry X, which teammate is better? Support, stunner and third-slot ladders. The carry is fixed; the teammates vary |
| `carries` | On boss Y, which carry is better? Best team per carry, compared on calibrated scores. The carries vary |
| `bosses` | Does boss Y's design do what it should? Weaknesses, shills, resistances and debuffs move the right teams |
| `team-shape` | Does a composition rule hold on real units? Anti-synergy, DQs, supportless, stunnerless, same-element, triple anomaly, buff alignment |
| `units` | Is unit Z viable where it should be? Release checks, floors and strength ratings for one unit or line |

A test goes where its **headline claim** belongs. Tests move whole, so a test with a minor second
claim stays with its first.

### Proposed assignment

For owner review before anything moves. TEST 91 already lives in `test-mechanics.mjs`.

| Suite | Tests | Count |
|----|----|----|
| `partners` | 3, 4, 5, 6, 7, 8, 9, 12, 14, 15, 17, 18, 22, 23, 25, 27, 30, 32, 33, 59, 60, 61, 64, 71, 79, 80, 81, 82, 83, 90, 92, 93, 95, 98, 105, 107, 108, 109, 110, 111, 113 | 41 |
| `carries` | 28, 47, 94, 99, 101, 112, 114, 116, 117, 119 | 10 |
| `bosses` | 19, 20, 29, 34, 35, 36, 37, 38, 39, 41, 42, 43, 44, 45, 48, 49, 50, 66, 75, 100, 106, 120 | 22 |
| `team-shape` | 1, 2, 11, 13, 31, 40, 46, 51, 52, 53, 54, 55, 56, 57, 58, 62, 65, 67, 68, 69, 72, 73, 74, 76, 77, 78, 84, 85, 86, 87, 89, 97 | 32 |
| `units` | 10, 16, 21, 24, 26, 63, 70, 88, 96, 102, 103, 104, 115, 118 | 14 |

Close calls, with the reason for the pick:

| Test | Placed in | Could also be | Why this one |
|----|----|----|----|
| 11 Caesar | `team-shape` | `units` | Its point is that Trigger/Caesar diametric synergy doesn't hyperinflate |
| 19 Orphie vs Cissia, Slugger | `bosses` | `carries` | The claim is Slugger's fire resistance |
| 28, 47 Alice vs Miyabi or Aria | `carries` | `partners` | The support line is shared; the carry varies |
| 40 Promeia vs Aria, Butcher | `team-shape` | `bosses` | The claim is the disorder bonus, not Butcher |
| 46 Norma sheer scaling | `team-shape` | `partners` | A buff-alignment rule shown on one line |
| 61 Norma vs Dialyn | `partners` | `bosses` | Stunner choice beside fixed carries; the bosses are only the setting |
| 84 Remielle off triple anomaly | `team-shape` | `carries` | Belongs with the triple-anomaly rules, 51 to 58 |
| 96 Miyabi/Astra/Yuzuha, Bringer | `units` | `partners` | A strength-rating claim about one line |

### Where new tests go

| What shipped | Usually adds tests to |
|----|----|
| A new carry | `units` (rates Good+ where it should), `carries` (place on the ladders of its bosses), `partners` (its own support and stunner ladders) |
| A new support or stunner | `partners` (place on existing ladders) |
| A new boss | `bosses` (its mechanics bite), `carries` (its carry ladder) |
| A rule change | `team-shape` |

### Layout

```
test-rankings.mjs              runner: loads data once, runs every suite, same flags as today
lib/test-harness.js            run(), flag parsing, KNOWN_RED, duplicate-number guard (both runners)
lib/ranking-fixtures.js        shared context: scoreSpec, LADDER_BOSSES, STRICT_LADDER_BOSSES
lib/ranking-asserts.js         the Part A helpers
tests/rankings/test-partners.mjs
tests/rankings/test-carries.mjs
tests/rankings/test-bosses.mjs
tests/rankings/test-team-shape.mjs
tests/rankings/test-units.mjs
```

Every file that holds tests starts with `test-`; libraries and the harness don't. The suite's name
for `--suite` drops the prefix: `--suite partners` runs `test-partners.mjs`.

Each suite exports one function that receives the context and calls `run` for its tests:

```javascript
export default function partners({ run, allUnits, bosses, allTeamEntries, scoreSpec, ... }) {
    run('TEST 4: YSG support ordering (Nightmare)', () => { /* body pasted unchanged */ });
}
```

Test bodies keep their indentation and text byte for byte. Only the file header and its imports
are new.

**Shared state.** `scoreSpec`, `LADDER_BOSSES` and `STRICT_LADDER_BOSSES` are used by more than one
suite and move to `lib/ranking-fixtures.js`. Everything else declared between tests is used inside
one suite and moves with its tests: `THIRD_ANOMALY_CASES` and `PARTNER_THIRDS` (`partners`),
`rungViolations` and `reportLadder` (`partners`), `rankedOn`, `has` and `teamOf` (`units`).

### Things that must not change

* **`node test-rankings.mjs` still runs everything** with its exit-code rules. The verification
  loop in `CLAUDE.md` and `test-all.cmd` call it exactly as they do today; only Part C removes a
  script from them.
* **Test numbers stay global and permanent.** TEST 90 stays TEST 90 in whichever file it moves to.
  Documentation refers to tests by number; renumbering would break those references. New tests take
  the next global number, whichever suite they land in. The harness throws if two suites register
  the same number.
* **`-N` filtering works across suites.** `node test-rankings.mjs -90 -94` finds both tests
  wherever they live. `--suite partners` (repeatable) runs one file.
* **Tests move whole.** Per `CLAUDE.md`, tests are never split into several tests.
* **`KNOWN_RED` stays one map per runner,** checked across that runner's whole run, so "exactly
  the listed set fails" means one thing. The harness is shared; the maps are not.

### Optional: filter by archetype at runtime

Archetype can be read from the scoring trace; intent can't. So archetype is a filter, not a file:
`--archetype anomaly` reports every test that scored an anomaly team, in whichever suite it lives.
It needs one place where every test score passes through. Suites import `scoreTeamForBoss` from
the harness rather than from `team-scorer.js`, and `lib/scoring-test-utils.js` takes the same
observer, so the harness can record `getTeamArchetype(team)` per test. The import line changes;
test bodies don't. This is the last step and can be dropped without affecting the rest.

## Part C: fold the cohesion fixture into `partners`

`test-cohesion.mjs` scores the twelve support-fit judgements in `cohesion-fixture.json` (pairs,
margins, bands and ladders) as a signal separate from the rankings suite, whose unrelated floors
drowned it out. A focused `partners` suite with Part A's helpers gives the same signal, so the
fixture becomes a second home for the same claims, and its notes already disagree with the tests.

Each entry goes one of three ways:

| Entry | Closest test | Fate |
|----|----|----|
| `sunna-astra-aria-anomaly` | 9 | Covered: delete, or add as a part |
| `claret-rina-over-astra` | 65 | Covered: delete, or add as a part |
| `soukaku-fine-on-ysg` | 18 | Covered: delete, or add as a part |
| `soukaku-bad-on-lycaon-yixuan` | 18 | Covered: delete, or add as a part |
| `sunna-rises-on-nangong-yixuan` | 15 | Covered: delete, or add as a part |
| `yuzuha-bad-on-yixuan-lucia` | 25 | Covered: delete, or add as a part |
| `banyue-astra-lucia-strong` | 14 | Covered: delete, or add as a part |
| `remielle-off-triple-anomaly-capped` | 84 | Covered: delete, or add as a part |
| `evelyn-stunner-ladder-pompey` | 7 | Covered: delete, or add as a part |
| `burnice-over-yanagi-neutral-third` | 81 | Covered: delete, or add as a part |
| `yanagi-over-burnice-yuzuha-third` | 81 | Covered: delete, or add as a part |
| `kafka-disorder-buff-whiffs-beside-velina` | none | New test in `test-partners.mjs` |

"Closest test" is matched on shared teams. The first job of this part is to check each pairing
assertion by assertion. An entry whose exact claim (same teams, same boss, same direction or band)
is already asserted is deleted. One that is only near a test becomes a new part of that test, never
a new test split from it.

The fixture's `provenance` field marks whether the owner stated an ordering or agreed to it after
seeing engine output. Every entry is `stated`, so the field carries nothing. Its rule survives as a
harness convention: never tune the engine toward an ordering the owner only confirmed from engine
output without re-deriving it first.

Then delete `test-cohesion.mjs` and `cohesion-fixture.json`, and in the same change remove the
script from the verification loop in `CLAUDE.md`, [verification loop](../tooling/verification-loop.md),
[`STATUS.md`](../STATUS.md), `test-all.cmd`, the [cohesion doc](../engine/cohesion.md) and the
[CLI reference](../tooling/cli-reference.md).

## Part D: one mechanics suite per engine concept

`test-mechanics.mjs` pins isolated engine rules on synthetic clones and direct engine calls. Its
tests already name the concept they pin, so the sort reads off the titles. It uses the same `run()`,
`-N` and `KNOWN_RED` code as rankings, so it moves onto `lib/test-harness.js` unchanged.

Part A does **not** apply here. Mechanics tests pin exact rules on purpose; they are what lets the
ranking tests loosen.

| Suite | Tests | Count |
|----|----|----|
| `test-bosses` | 1, 2, 3, 37, 38, 39, 41, 46, 47, 52, 64, 68: variations, lenient mode, weaknesses, shills, defensive assists, pseudorupture | 12 |
| `test-predicates` | 4, 6, 19, 29, 33, 35, 36, 43, 53, 55, 65, 67: conditionals, predicates, UnitContext, tier shift, faction join | 12 |
| `test-structure` | 24, 25, 26, 34, 40, 42, 45, 58, 60, 61, 63, 66: stun window, carries, conventional fit, rotation, team pool | 12 |
| `test-disorders` | 15, 16, 17, 18, 20, 28, 30, 31, 44, 56: disorder supply, vortex, buildup, anomaly crit | 10 |
| `test-buffs` | 5, 21, 22, 23, 27, 32, 48, 57: buff pricing, chains, quick assists, element factor | 8 |
| `test-ultimates` | 9, 10, 11, 12, 13, 14, 59 | 7 |
| `test-armorer` | 7, 8, 49, 50, 51, 54, 62 | 7 |

```
test-mechanics.mjs             runner: loads data once, runs every suite, same flags as today
lib/mechanics-fixtures.js      shared context: traceLines, unitNamed, cloneAs
tests/mechanics/test-bosses.mjs
tests/mechanics/test-predicates.mjs
tests/mechanics/test-structure.mjs
tests/mechanics/test-disorders.mjs
tests/mechanics/test-buffs.mjs
tests/mechanics/test-ultimates.mjs
tests/mechanics/test-armorer.mjs
```

**Shared state.** `traceLines`, `unitNamed` and `cloneAs` are used across five suites and move to
`lib/mechanics-fixtures.js`. `bossProbe` is used only by TESTs 46 and 47 and moves with them into
`test-bosses.mjs`.

**Same rules as rankings:** test numbers are global within the runner and permanent, `-N` works
across suites, `--suite` picks one file, tests move whole, and the test bodies move byte for byte.
If the owner approves moving rankings TESTs 53, 54 and 76 to 78 here, they take the next mechanics
numbers. Their rankings numbers are retired, never reused, and every doc reference to them is
updated in the same change.

## Migration, in safe steps

Steps 1 and 2 end with the same proof: the **sorted** set of PASS and FAIL lines is identical to the
run before (output order changes once tests are grouped by suite), the test count is 119, and
`git diff` shows nothing under `app/`.

1. **Harness and runner.** Pull `run()`, flag parsing, `KNOWN_RED` and the exit-code logic into
   `lib/test-harness.js`, and the shared state into `lib/ranking-fixtures.js`. No test moves.
2. **Move tests, one suite at a time,** cut and paste only. Smallest first, so the harness is proven
   on easy files: `carries`, `units`, `bosses`, `team-shape`, then `partners`. Add `--suite` with
   the first move.
3. **Fold the cohesion fixture (Part C).** Every entry is either confirmed as already asserted or
   added to `test-partners.mjs`, and the new parts pass, before the two files are deleted. Proof:
   the rankings run passes with the added parts; `test-cohesion.mjs` is gone from every loop.
4. **Update the docs that describe the suite:** the rankings line in `CLAUDE.md`'s verification
   loop, the [verification loop](../tooling/verification-loop.md), and the "where new tests go"
   table above as the durable rule.
5. **Add the helpers.** New tests use them from now on.
6. **Convert as you go.** Don't rewrite every assertion in one pass. When an assertion fails during
   a release, decide whether it's a real regression or a close pair that flipped. If it's a close
   pair, rewrite it with the helper that says what was meant.
7. **Optional:** the `--archetype` filter.
8. **Mechanics (Part D).** Move `test-mechanics.mjs` onto `lib/test-harness.js`, then move its
   suites one at a time, smallest first. Same proof as steps 1 and 2, with a test count of 68.
   Independent of steps 3 to 7; it can run any time after step 1.

**A mechanical check for every move.** A small script extracts each `run('TEST n: ...')` block from
the old file and from the new suite files and compares them byte for byte. It must report every
test number exactly once, with no body changed. This catches a test lost or duplicated in a cut,
which a green run cannot.

## What this does not fix

* **It fixes none of the open review flags.** The Pompey, Priest and Full AoD problems are engine
  problems. This feature makes their tests say the right thing, nothing more.
* **It does not touch the scorer.** The
  [scorer-math spec](scorer-math-every-curve-earns-its-place.md) stays separate. Its
  support-utilization item would mostly move `partners`, which is now one suite to watch.
* **Looser tests can hide small real changes.** A real 4-point regression between two teams in the
  same band will pass `sameBand`. That's the deliberate trade. Mechanics tests still pin engine
  rules exactly, and `score-delta.mjs` still shows every score that moved.
* **Choosing each size is still a judgement call.** The helpers make the owner say "one band" or
  "same band" out loud. They can't say it for the owner.
* **The total number of tests does not shrink.** `partners` stays the largest suite, at about a
  third of the tests.

## Open questions

* The assignment table and its close calls. [CONFIRM: assignment]
* TESTs 53 (legality), 54 (regression guard) and 76 to 78 (armorer levers) pin engine rules on real
  units. Move them to `test-mechanics.mjs`, beside TEST 91, or keep them in `team-shape`?
  [CONFIRM: move rule tests to mechanics]
* The default tolerance for `notBehind`. Half a band is a guess. [CONFIRM: default tolerance]
* Should `edges` exist at all, or should every "slightly ahead" become `sameBand` plus a comment?
  [CONFIRM: keep `edges`]
* Is the `--archetype` filter worth building? [CONFIRM: archetype filter]
* The mechanics assignment table. [CONFIRM: mechanics assignment]
