# FEATURE: Intent-sized tests, split by what each test claims

**Status:** accepted (owner). Covers the rankings and mechanics runners. Test tooling only; no
engine or data change. Built; open until the owner has checked it.

Four changes to the test runners that belong together:

* **Part A:** every ranking assertion says *how big* a difference it means, not only which way it
  points.
* **Part B:** the single rankings file is split into five suites, one per kind of claim, with a
  number series per suite.
* **Part C:** `test-cohesion.mjs` and `cohesion-fixture.json` are folded into the ranking suites
  and deleted.
* **Part D:** `test-mechanics.mjs` is split the same way, one suite per engine concept, on the same
  shared harness, and takes in the rankings tests that are really kit or rule checks.

**The line between the two runners:** a ranking test checks the relative strength of teams or
units. A test that checks whether a specific part of a kit, or a specific rule, fired is a
mechanics test, even when it uses real units.

`test-recommendations.mjs` is out of scope for now (owner): it waits one release after its last
round of fixes, so a failure there keeps meaning only "the engine regressed". It keeps its
`TEST n` numbers, and later gets the same treatment on `lib/test-harness.js`, with its scenario
tables (TESTs 69 to 71 and their helpers) as one suite.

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
measured in bands from `rankBandEpsilon`, on **calibrated** scores, which is what the results page
bands.

| Helper | Passes when | Use it for |
|----|----|----|
| `clearlyAbove(a, b, { bands = 1 })` | `a` is at least `bands` bands over `b` | "Clear frontrunner", "should beat" |
| `notBehind(a, b, { bands = 0.5 })` | `a` is no more than `bands` bands under `b` | "Should not lose to" |
| `sameBand(a, b)` | `a` and `b` are within one band | "Comparable", "should share a band" |
| `edges(a, b)` | `a > b` **and** the two are within one band | "Stronger, but in the same band". Both halves matter |
| `nearBest(team, boss, { bands })` | `team` is within `bands` bands of that boss's best team | Replaces most raw floors |
| `farBelowBest(team, boss, { bands })` | `team` is at least `bands` bands under the boss's best | "Useless here", anti-synergy |
| `ladder(boss, steps)` | Each step is `notBehind` the next, ties are `sameBand` | Partner and carry ladders |

`ladder` takes steps best first, ties grouped, one step per line. The
[tier-list ladders](../ux/ladders.md) are a reference when writing these, never their source.

### Rules that go with the helpers

* **Absolute numbers stay only where they mean something absolute.** Viability (`score > 0`) and
  strength ratings ("rates Good+") are fixed scales. Everything else becomes relative to another
  team or to the boss's best.
* **Helpers always compare calibrated scores,** within an archetype or across.
* **Calibration is regenerated before the tests run,** not after, so a data change can't be judged
  against stale anchors. Both the production and the preview file are regenerated.
* **A failure explains itself.** A failing helper prints the gap in bands and, for a two-team
  comparison, the layer-by-layer breakdown of both teams side by side, reusing what
  `matchups.js --debug` already produces.

### Which helper each suite leans on

| Suite | Main helpers | Absolute checks that stay |
|----|----|----|
| `partners` | `ladder`, `notBehind`, `sameBand`, `edges` | none |
| `carries` | `ladder`, `sameBand`, `clearlyAbove` | none |
| `bosses` | `nearBest`, `farBelowBest`, `clearlyAbove` | DQ (`<= 0`) |
| `shape` | `farBelowBest`, `notBehind` | DQ, legality |
| `units` | `nearBest` | strength ratings |

## Part B: one suite per kind of claim

### The five suites

| Suite | Prefix | The question every test in it answers |
|----|----|----|
| `partners` | `RP` | Beside carry X, which teammate is better? Support, stunner and third-slot ladders. The carry is fixed; the teammates vary |
| `carries` | `RC` | On boss Y, which carry is better? Best team per carry. The carries vary |
| `bosses` | `RB` | Does boss Y's design move the right teams? Weaknesses, shills, resistances and debuffs |
| `shape` | `RS` | Does a composition rule show up in team strength? Anti-synergy, supportless, stunnerless, same-element, triple anomaly, buff alignment |
| `units` | `RU` | Is unit Z viable where it should be? Release checks, floors and strength ratings for one unit or line |

A test goes where its **headline claim** belongs. Tests move whole, so a test with a minor second
claim stays with its first.

### Test IDs

A test ID is its suite's prefix and a two-digit number, counting from 01 with no gaps at
migration: `RP03`, `MB14`. The title becomes `RP03: <old description>`.

* `node test-rankings.mjs -RP03` reruns one test. `--suite partners` (repeatable) runs one file.
* IDs are permanent after migration. A new test takes the next number in its suite. A retired ID
  is not reused.
* The harness throws on a duplicate ID, or an ID whose prefix is not its file's.
* Within a file, tests are in ID order.

### Old-to-new numbering

The record that nothing was lost. Read `RP01=3` as "RP01 was TEST 3". In the `R` rows, plain
numbers are old **rankings** tests; in the `M` rows, plain numbers are old **mechanics** tests and
`R20` is old rankings TEST 20. `new-` entries are the Part C tests.

| Prefix | Count | IDs |
|----|----|----|
| `RP` | 42 | RP01=3, RP02=4, RP03=5, RP04=6, RP05=7, RP06=8, RP07=9, RP08=12, RP09=14, RP10=15, RP11=17, RP12=18, RP13=22, RP14=23, RP15=25, RP16=27, RP17=30, RP18=32, RP19=33, RP20=59, RP21=60, RP22=61, RP23=71, RP24=79, RP25=80, RP26=81, RP27=82, RP28=83, RP29=90, RP30=92, RP31=93, RP32=95, RP33=98, RP34=105, RP35=107, RP36=108, RP37=109, RP38=110, RP39=111, RP40=113, RP41=new-kafka, RP42=new-yuzuha |
| `RC` | 10 | RC01=28, RC02=47, RC03=94, RC04=99, RC05=101, RC06=112, RC07=114, RC08=116, RC09=117, RC10=119 |
| `RB` | 16 | RB01=19, RB02=29, RB03=34, RB04=35, RB05=36, RB06=37, RB07=39, RB08=41, RB09=42, RB10=43, RB11=44, RB12=45, RB13=48, RB14=100, RB15=106, RB16=120 |
| `RS` | 24 | RS01=1, RS02=2, RS03=11, RS04=13, RS05=31, RS06=40, RS07=46, RS08=51, RS09=52, RS10=54, RS11=55, RS12=56, RS13=57, RS14=58, RS15=62, RS16=67, RS17=69, RS18=72, RS19=84, RS20=85, RS21=86, RS22=89, RS23=97, RS24=new-remielle |
| `RU` | 14 | RU01=10, RU02=16, RU03=21, RU04=24, RU05=26, RU06=63, RU07=70, RU08=88, RU09=96, RU10=102, RU11=103, RU12=104, RU13=115, RU14=118 |
| `MB` | 16 | MB01=1, MB02=2, MB03=3, MB04=37, MB05=38, MB06=39, MB07=41, MB08=46, MB09=47, MB10=52, MB11=64, MB12=68, MB13=R20, MB14=R50, MB15=R75, MB16=R87 |
| `MP` | 15 | MP01=4, MP02=6, MP03=19, MP04=29, MP05=33, MP06=35, MP07=36, MP08=43, MP09=53, MP10=55, MP11=65, MP12=67, MP13=R68, MP14=R73, MP15=R74 |
| `MS` | 13 | MS01=24, MS02=25, MS03=26, MS04=34, MS05=40, MS06=42, MS07=45, MS08=58, MS09=60, MS10=61, MS11=63, MS12=66, MS13=R53 |
| `MD` | 12 | MD01=15, MD02=16, MD03=17, MD04=18, MD05=20, MD06=28, MD07=30, MD08=31, MD09=44, MD10=56, MD11=R38, MD12=R49 |
| `MF` | 8 | MF01=5, MF02=21, MF03=22, MF04=23, MF05=27, MF06=32, MF07=48, MF08=57 |
| `MU` | 7 | MU01=9, MU02=10, MU03=11, MU04=12, MU05=13, MU06=14, MU07=59 |
| `MA` | 13 | MA01=7, MA02=8, MA03=49, MA04=50, MA05=51, MA06=54, MA07=62, MA08=R64, MA09=R65, MA10=R66, MA11=R76, MA12=R77, MA13=R78 |

Rankings: 119 old tests, less 16 that move to mechanics, plus 3 new, is 106. Mechanics: 68 plus
those 16 is 84.

### Rankings tests that move to mechanics

| Old | New | What it checks |
|----|----|----|
| 20 | MB13 | Fire resistance disqualifies Burnice teams |
| 38 | MD11 | No accidental vortex effect on attack and rupture teams |
| 49 | MD12 | Jane's vortex buff fires more on a vortex boss |
| 50 | MB14 | A stun shill disqualifies stunnerless teams |
| 53 | MS13 | Team legality |
| 64 | MA08 | Rina's DEF buff reaches Claret |
| 65 | MA09 | CD buff is nearly dead on an armorer |
| 66 | MA10 | Electric resistance disqualifies Claret |
| 68 | MP13 | Burnice's `notPresent:velina` promotion |
| 73 | MP14 | Wind anomaly unlocks Dialyn's provision for Pyrois |
| 74 | MP15 | Sigrid takes no penalty without wind anomaly |
| 75 | MB15 | A stunless DPS satisfies the stun shill |
| 76 | MA11 | Armorer lever dependency is graded |
| 77 | MA12 | Stacked defense shred is cumulative |
| 78 | MA13 | ATK earns an armorer no credit |
| 87 | MB16 | Resisted sub-DPS is disqualified, resisted stunner only penalised |

Close calls that **stay** in rankings because the test compares team strength: 29 (RB02), 55
(RS11), 62 (RS15), 69 (RS17) and 106 (RB15). [CONFIRM: owner review of both lists]

Moved tests keep their assertions. Part A does not apply to them.

### Where new tests go

| What shipped | Usually adds tests to |
|----|----|
| A new carry | `units` (rates Good+ where it should), `carries` (place on the ladders of its bosses), `partners` (its own support and stunner ladders) |
| A new support or stunner | `partners` (place on existing ladders) |
| A new boss | `bosses` (its mechanics bite), `carries` (its carry ladder) |
| A rule change | mechanics; `shape` too if it changes which teams are strong |
| A new kit mechanic | mechanics |

### Layout

```
test-rankings.mjs              runner: loads data once, runs every suite
lib/test-harness.js            run(), flag parsing, KNOWN_RED, ID guard (both runners)
lib/ranking-shared.js        shared context: LADDER_BOSSES, STRICT_LADDER_BOSSES
lib/ranking-asserts.js         the Part A helpers
tests/rankings/test-partners.mjs
tests/rankings/test-carries.mjs
tests/rankings/test-bosses.mjs
tests/rankings/test-shape.mjs
tests/rankings/test-units.mjs
```

Every file that holds tests starts with `test-`; libraries and the harness don't. The suite's name
for `--suite` drops the prefix: `--suite partners` runs `test-partners.mjs`.

Each suite exports one function that receives the context and calls `run` for its tests:

```javascript
export default function partners({ run, allUnits, bosses, allTeamEntries, scoreSpec, ... }) {
    run('RP02: YSG support ordering (Nightmare)', () => { /* body pasted unchanged */ });
}
```

**Shared state.** `scoreSpec` is used by both runners and moves to `lib/scoring-test-utils.js`.
`LADDER_BOSSES` and `STRICT_LADDER_BOSSES` move to `lib/ranking-shared.js`. Everything else
declared between tests is used inside one suite and moves with its tests: `THIRD_ANOMALY_CASES`,
`PARTNER_THIRDS`, `rungViolations` and `reportLadder` (`partners`), `rankedOn`, `has` and `teamOf`
(`units`).

### Things that must not change

* **`node test-rankings.mjs` still runs every ranking suite** with its exit-code rules.
* **Tests move whole.** Per `CLAUDE.md`, tests are never split into several tests.
* **`KNOWN_RED` stays one map per runner,** keyed by ID and checked across that runner's whole
  run, so "exactly the listed set fails" means one thing. The harness is shared; the maps are not.

## Part C: fold the cohesion file into the ranking suites

`test-cohesion.mjs` scores the twelve support-fit judgements in `cohesion-fixture.json` (pairs,
margins, bands and ladders) as a signal separate from the rankings suite. Focused suites with
Part A's helpers give the same signal, so the cohesion file is a second home for the same claims.

| Entry | Fate |
|----|----|
| `sunna-astra-aria-anomaly` | Covered by RP07 |
| `claret-rina-over-astra` | Covered by MA09 |
| `soukaku-fine-on-ysg` | Covered by RP12 |
| `soukaku-bad-on-lycaon-yixuan` | Covered by RP12 |
| `sunna-rises-on-nangong-yixuan` | Covered by RP10 (which allows a tie) |
| `banyue-astra-lucia-strong` | Covered by RP09 |
| `evelyn-stunner-ladder-pompey` | Covered by RP05 |
| `burnice-over-yanagi-neutral-third` | Covered by RP26 |
| `yanagi-over-burnice-yuzuha-third` | Covered by RP26 |
| `kafka-disorder-buff-whiffs-beside-velina` | New test RP41: `clearlyAbove` on Butcher, sized so the bug its note describes still fails it |
| `yuzuha-bad-on-yixuan-lucia` | New test RP42: `farBelowBest` on the neutral boss (RP15 covers only Priest and Hunter) |
| `remielle-off-triple-anomaly-capped` | New test RS24: `farBelowBest` on the neutral boss (RS19 makes a different claim) |

The file's `provenance` field marks whether the owner stated an ordering or agreed to it after
seeing engine output. Every entry is `stated`, so the field carries nothing. Its rule survives as a
harness convention: never tune the engine toward an ordering the owner only confirmed from engine
output without re-deriving it first.

Then delete `test-cohesion.mjs` and `cohesion-fixture.json`.

### The verification loop afterwards

```
node generate-calibration.mjs
node generate-calibration.mjs --preview
node test-mechanics.mjs && node test-rankings.mjs && node test-recommendations.mjs && node test-bucketing.mjs
node calibration-check.mjs
```

`test-plan.mjs` covers the plan selection flow, not agent interactions, so it leaves the routine
loop. Run it when that flow changes. `test-all.cmd`, `CLAUDE.md`, the
[verification loop](../tooling/verification-loop.md), [`STATUS.md`](../STATUS.md), the
[cohesion doc](../engine/cohesion.md) and the [CLI reference](../tooling/cli-reference.md) change
to match.

## Part D: one mechanics suite per engine concept

`test-mechanics.mjs` pins isolated engine rules. Its tests already name the concept they pin, so
the sort reads off the titles. It uses the same `run()`, `-N` and `KNOWN_RED` code as rankings, so
it moves onto `lib/test-harness.js`.

Part A does **not** apply here. Mechanics tests pin exact rules on purpose; they are what lets the
ranking tests loosen.

| Suite | Prefix | Concept |
|----|----|----|
| `test-bosses` | `MB` | Variations, lenient mode, weaknesses, resistances, shills, defensive assists, pseudorupture |
| `test-predicates` | `MP` | Conditionals, predicates, UnitContext, tier shift, faction join |
| `test-structure` | `MS` | Stun window, carries, conventional fit, rotation, team pool, legality |
| `test-disorders` | `MD` | Disorder supply, vortex, buildup, anomaly crit |
| `test-buffs` | `MF` | Buff pricing, chains, quick assists, element factor |
| `test-ultimates` | `MU` | Ultimates |
| `test-armorer` | `MA` | Armorer |

```
test-mechanics.mjs             runner: loads data once, runs every suite
lib/mechanics-shared.js      shared context: traceLines, unitNamed, cloneAs
tests/mechanics/test-<concept>.mjs
```

**Shared state.** `traceLines`, `unitNamed` and `cloneAs` are used across several suites and move
to `lib/mechanics-shared.js`. `bossProbe` is used only by MB08 and MB09 and moves with them into
`test-bosses.mjs`.

## Migration, in safe steps

`git diff` shows nothing under `app/` except comment references (step 4).

1. **Harness and runners.** Pull `run()`, flag parsing, `KNOWN_RED` and the exit-code logic into
   `lib/test-harness.js`, and move both runners onto it. No test moves. Proof: the same PASS and
   FAIL lines as before.
2. **Renumber in place.** Retitle every test in the two single files from the table above. Proof:
   the same PASS and FAIL lines once mapped through the table. IDs are now unique across both
   runners.
3. **Move tests, one suite at a time,** cut and paste only, smallest first. Add `--suite` with the
   first move. The 16 rule checks go to their mechanics suites. Proof: the same sorted PASS and
   FAIL lines, 103 rankings tests and 84 mechanics tests.
4. **Update references to old numbers** in docs, `CLAUDE.md` and code comments. References to
   `test-recommendations.mjs` numbers stay. Regenerate calibration if a fingerprinted file's
   comments changed; only the fingerprint and date may differ.
5. **Add the helpers.** New tests use them from now on.
6. **Fold in the cohesion file (Part C):** write RP41, RP42 and RS24, confirm each covered entry
   assertion by assertion, then delete the two files and update the verification loop.
7. **Convert as you go.** Don't rewrite every assertion in one pass. When an assertion fails during
   a release, decide whether it's a real regression or a close pair that flipped. If it's a close
   pair, rewrite it with the helper that says what was meant.

**A mechanical check for every move.** A small script extracts each `run(...)` block from the old
files and from the new suite files, maps old numbers to IDs through the table, and compares the
bodies byte for byte. It must report every test exactly once, with no body changed. This catches a
test lost or duplicated in a cut, which a green run cannot.

## What this does not fix

* **It fixes none of the open review flags.** The Pompey, Priest and Full AoD problems are engine
  problems. This feature makes their tests say the right thing, nothing more.
* **It does not touch the scorer.** The
  [scorer-math spec](scorer-math-every-curve-earns-its-place.md) stays separate.
* **Looser tests can hide small real changes.** A real 4-point regression between two teams in the
  same band will pass `sameBand`. That's the deliberate trade. Mechanics tests still pin engine
  rules exactly, and `score-delta.mjs` still shows every score that moved.
* **Choosing each size is still a judgement call.** The helpers make the owner say "one band" or
  "same band" out loud. They can't say it for the owner.
* **The total number of tests does not shrink.** `partners` stays the largest suite.
