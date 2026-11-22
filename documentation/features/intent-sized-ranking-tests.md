# FEATURE: Intent-sized ranking tests, split by archetype

**Status:** proposed (owner, 2026-11-19). Test tooling only; no engine or data change. Nothing is
built.

Two changes to `test-rankings.mjs` that belong together:

* **Part A:** every ranking assertion says *how big* a difference it means, not only which way it
  points.
* **Part B:** the single rankings file is split into one suite per carry archetype, plus one for
  tests that compare across archetypes.

Part B is the natural moment to do Part A, because every test gets touched anyway. Part A does not
depend on Part B and can start first.

## The problem

### 1. The tests can't tell a regression from a wobble

Almost every assertion in `test-rankings.mjs` is one of two kinds. TEST 3 shows both:

```javascript
assert(tOrphie >= 315, ...);         // raw floor
assert(tOrphie > tCissia, ...);      // strict order, any margin
```

Out of roughly 290 asserts, only a handful use `rankBandEpsilon`, the band the results page
already uses to group near-equal teams.

Each kind breaks in its own way when a release lands:

| Kind | Breaks when | What it actually means |
|----|----|----|
| Raw floor (`>= 315`) | A retune shifts every score, as the 3.4 buff and burst weights did | Nothing. The ordering we care about may be untouched |
| Strict order (`a > b`) | A new unit or a weight change moves one team by a point or two | Usually nothing, if the two teams were close to begin with |
| Either | A real regression | Something |

The suite reports all three rows the same way, as `FAIL`. Sorting real failures from noise is
most of the work after a release.

The owner's own expectations are already sized. From the
[top-teams review](../../matchups/top-teams-review.md) (calibrated preview scores, 2026-11-19):

| Expectation as the owner wrote it | Today | What a test would need to say |
|----|----|----|
| Phoenix and Sunbringer "clear frontrunners over Evelyn" (Pompey) | Evelyn 388.5, Phoenix 386.4, Sunbringer 384.0 | Phoenix ahead of Evelyn by at least one band |
| Banyue "comparable to Evelyn" (Pompey) | Banyue 361.6, 27 under | Banyue within one band of Evelyn |
| Sunbringer and YSG "should at least share a band" (Priest) | Sunbringer 309.8, YSG 316.2 | Same band |
| Soldier 11 ahead of YSG is "glaring" (Pompey) | Soldier 11 328.1, YSG 325.1 | YSG not behind Soldier 11 |

None of those can be written as `>` or `>=` without losing what was meant. A strict `>` would
pass the Phoenix line the moment Phoenix edged Evelyn by 0.1, which is not "clear frontrunner".

### 2. One file holds everything

`test-rankings.mjs` is 3,189 lines and 112 tests. All of them load in one process and report in
one stream. When a new anomaly unit lands, its failures are mixed in with attack and rupture
tests that have nothing to do with it. There is no way to run "just the anomaly ladders" short of
listing test numbers by hand.

## Part A: an assertion vocabulary

A small set of helpers in a shared module (`lib/ranking-asserts.js`). Each one names an intent.
All widths are measured in bands from `rankBandEpsilon`, so the tests and the results page agree
on what "the same band" means.

| Helper | Passes when | Use it for |
|----|----|----|
| `clearlyAbove(a, b, { bands = 1 })` | `a` is at least `bands` bands over `b` | "Clear frontrunner", "much better", "should beat" |
| `notBehind(a, b, { bands = 0.5 })` | `a` is no more than `bands` bands under `b` | "Should not lose to", "ahead of X is wrong" |
| `sameBand(a, b)` | `a` and `b` are within one band | "Comparable", "should share a band" |
| `edges(a, b)` | `a > b` and within one band of it | "Slightly ahead". Fragile by design; use sparingly and say why |
| `nearBest(team, boss, { bands })` | `team` is within `bands` bands of that boss's best team | Replaces most raw floors |
| `farBelowBest(team, boss, { bands })` | `team` is at least `bands` bands under the boss's best | "Useless here", anti-synergy checks |
| `ladder(boss, steps)` | Each step is `notBehind` the next, ties are `sameBand` | Support, stunner and carry ladders |

`ladder` takes steps in the same shape as the
[tier-list ladders](tier-list-ladders.md) feature: best first, ties grouped, one step per line.
The two features can share ladder definitions later.

### Rules that go with the helpers

* **Absolute numbers stay only where they mean something absolute.** Viability (`score > 0`) and
  strength ratings ("no better than Good" on Revenant) are fixed scales. Everything else becomes
  relative to another team or to the boss's best.
* **Comparing across archetypes uses calibrated scores.** Raw scores are only comparable inside
  one archetype. The helpers read each team's carry archetype from the scoring trace and **throw**
  if asked to compare raw scores across archetypes. This catches a mistake that today fails
  silently.
* **A failure explains itself.** A failing helper prints the gap in bands, not just two numbers.
  For a two-team comparison it also prints the layer-by-layer breakdown of both teams side by
  side, reusing what `matchups.js --debug` already produces. "Evelyn gained 9 from burst on
  Pompey" is a lead; `386.4 > 388.5 failed` is not.

### Example

TEST 3 today, and the same test with its intent written down. The sizes here are illustrations;
choosing the real ones is the owner's call.

```javascript
// Today
assert(tOrphie >= 315, ...);
assert(tOrphie > tCissia, ...);

// Intent-sized
nearBest(trigOrphie, ucc, { bands: 3 });   // a strong UCC team, not a fringe one
edges(trigOrphie, trigCissia);              // Orphie slightly ahead: same band, still first
```

The second form survives a retune that lifts every score by 4%. It still fails if Orphie drops
behind Cissia, or falls out of the top group on UCC.

## Part B: one suite per archetype

### Layout

```
test-rankings.mjs                 runner: loads data once, runs every suite, same flags as today
lib/ranking-harness.js            run(), KNOWN_RED handling, -N filtering, shared fixtures
lib/ranking-asserts.js            the Part A helpers
tests/rankings/attack.mjs
tests/rankings/armorer.mjs
tests/rankings/anomaly.mjs
tests/rankings/rupture.mjs
tests/rankings/cross-archetype.mjs
```

The four archetype files match the four archetypes the engine reports and calibrates
(`attack`, `armorer`, `anomaly`, `rupture`). Totalize, stunless and monoshock teams go with their
carry's archetype.

### Things that must not change

* **`node test-rankings.mjs` still runs everything** and keeps its exit-code rules. The six-suite
  verification loop in `CLAUDE.md` and `test-all.cmd` work unchanged.
* **Test numbers stay global and permanent.** TEST 90 stays TEST 90 in whichever file it moves
  to. About 285 references to test numbers sit in `documentation/`; renumbering would break all
  of them. New tests take the next global number, whichever suite they land in.
* **`-N` filtering works across suites.** `node test-rankings.mjs -90 -94` finds both tests
  wherever they live. A new `--suite anomaly` flag runs one file.
* **Tests move whole.** A test that compares across archetypes goes to `cross-archetype.mjs`
  intact. Per `CLAUDE.md`, tests are never split into several tests.
* **`KNOWN_RED` stays one map,** checked across the whole run. One map keeps "exactly the listed
  set fails" meaning one thing.

### Sorting tests into suites

This can be done by measurement, not by reading 112 tests. Instrument the harness for one run so
`run()` records the carry archetype of every team each test scores:

* Every team in one archetype: the test goes to that archetype's file.
* Teams in more than one archetype: `cross-archetype.mjs`.

The owner then reviews the proposed list before anything moves.

## Migration, in safe steps

1. **Harness and runner.** Pull `run()`, flag parsing and `KNOWN_RED` into
   `lib/ranking-harness.js`. No test moves. Proof: identical PASS/FAIL output before and after.
2. **Move tests.** One archetype at a time, cut and paste only, no edits. Proof: the same PASS
   set and the same score dump. Nothing in the engine changed, so `score-dump.mjs` output must be
   byte-identical.
3. **Add the helpers.** New tests use them from now on.
4. **Convert as you go.** Don't rewrite 290 assertions in one pass. When an assertion fails
   during a release, decide whether it's a real regression or a close pair that flipped. If it's
   a close pair, rewrite it with the helper that says what was meant. The tests that fail most
   often get converted first, and they're the ones causing the most work.

## What this does not fix

* **It fixes none of the open review flags.** The Pompey, Priest and Full AoD problems are engine
  problems. This feature makes their tests say the right thing, nothing more.
* **Looser tests can hide small real changes.** A real 4-point regression between two teams in
  the same band will pass `sameBand`. That's the deliberate trade. Mechanics tests still pin
  engine rules exactly, and `score-delta.mjs` still shows every score that moved.
* **Choosing each size is still a judgement call.** The helpers make the owner say "one band" or
  "same band" out loud. They can't say it for the owner.
* **The single 3,189-line file becomes five smaller ones,** but the total number of tests does not
  shrink.

## Open questions

* The default tolerance for `notBehind`. Half a band is a guess. [CONFIRM: default tolerance]
* Should triple anomaly have its own file, or stay in `anomaly.mjs`? It has its own calibration
  story through Remielle. [CONFIRM: anomaly granularity]
* Should `edges` exist at all, or should every "slightly ahead" become `sameBand` plus a comment?
  [CONFIRM: keep `edges`]
* Where do boss-design checks go, such as "the favoured unit leads on its release boss"? They're
  usually single-archetype, but they're about the boss. [CONFIRM: a `bosses.mjs` suite, or file by
  archetype]
