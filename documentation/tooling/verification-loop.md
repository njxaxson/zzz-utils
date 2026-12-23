# The Verification Loop

After any change to `team-scorer.js`, `pull-engine.js` or the data files, regenerate
calibration, run **all four** suites, then certify.

```bash
node generate-calibration.mjs && node generate-calibration.mjs --preview
node test-mechanics.mjs && node test-rankings.mjs && node test-recommendations.mjs && node test-bucketing.mjs
node calibration-check.mjs
```

## The other suites

`test-bucketing.mjs` caught a structural change that had inverted a
[Deadly Assault allocation](../bucketing/deadly-assault.md) — nothing in the scoring suite saw
it, because every individual team still scored correctly.

`test-plan.mjs` covers the custom plan selection flow: pins, fixed teams, plan validation and
share-link encoding. It is not part of the routine loop. Run it when `custom-plan.js`,
`roster-share.js` or the plan flow changes.

## Before a release

`node release-check.mjs --full` runs the data drift checks, the calibration freshness checks, the
four suites, `calibration-check.mjs` and doc-lint, then prints the checks only a person can make.
Errors exit 1; warnings do not. The data checks are shared with the Tier List, which logs them
(`app/public/lib/common/data-checks.js`).

## Why a stale `calibration.json` fails silently

Most assertions compare raw scores, which is what pins the engine's own behaviour, so stale
anchors pass them.

But [calibration](../engine/calibration.md) anchors are fitted to the corpus that the engine and
the data produce. A change to `team-scorer.js`, `units.json` or `bosses.json` invalidates them,
and the calibrated ladders and ranking helpers are then judged against the wrong anchors.

The cheap guard, if you only want to know *whether* regeneration is needed:

```bash
node generate-calibration.mjs --check   # exits 1 when the committed file is stale
```

It compares a SHA-256 fingerprint over exactly those three files.

## Why `KNOWN_RED` works the way it does

`test-mechanics.mjs`, `test-rankings.mjs` and `test-recommendations.mjs` each keep a `KNOWN_RED`
map from test ID to reason, for assertions that
encode an ordering the owner believes correct but the engine does not yet produce.

| Failing set | Exit code |
|----|----|
| Exactly the `KNOWN_RED` set | 0 |
| Anything else fails | 1 |
| A listed test **starts passing** | 1 |

That third row is the interesting one. A stale list stops meaning anything — if entries can
linger after they are fixed, nobody trusts the list and it stops being a record of real
disagreements between the owner and the engine.

**So check the exit code, not the word "failed" in the output.** A run that prints failures and
exits 0 is a passing run.

Every entry needs its reason and what would clear it.

> **Never add an entry to silence a regression.**

A known-red test hides any *new* failure in its other parts, so a rule it covers also needs a
green guard, usually a row in a [scenario table](../recommendations/scenario-tables.md).

If only one assertion in a multi-assertion test is red, **do not split the test** — that causes
havoc with IDs and `KNOWN_RED` alike. Collect violations into an array and assert once at
the end, so every rung is exercised and the failure message shows the whole shape of the problem
rather than stopping at the first disagreement. RP24, RP26, RP27 and RP29 all use this pattern; RP29
is the clearest example.

## Test conventions

Each case is a `run('RP03: description', () => { … })` block in a suite under `tests/`. The prefix
names the suite; a new test takes its next number, and a retired ID is not reused.
`test-recommendations.mjs` numbers its tests `TEST n`.

| What shipped | Usually adds tests to |
|----|----|
| A new carry | `units`, `carries`, `partners` |
| A new support or stunner | `partners` |
| A new boss | `bosses`, `carries` |
| A rule change | mechanics; `shape` too if it changes which teams are strong |
| A new kit mechanic | mechanics |

In ranking tests, prefer the helpers in `lib/ranking-asserts.js` (`clearlyAbove`, `notBehind`,
`sameBand`, `edges`, `nearBest`, `farBelowBest`, `ladder`), which size a claim in rank bands.
Never tune the engine toward an ordering the owner only confirmed from engine output.

Build teams with `scoreForTeamString`, filter bosses with `withBosses`, look up scores with
`scoreMapForBoss`, and assert with `assert(condition, message)`.

Failure messages should embed the actual scores — that is what makes a regression diagnosable.

When engine retuning forces a threshold change, update it and note why in the comment block.

### Assert the mechanism, not the total

An absolute score is not on any effectiveness scale, so it moves on nearly every engine change
and has to be re-baselined for reasons unrelated to what the test guards. Worse, re-pinning it
silently codifies whatever the engine currently does, including orderings the owner rejects.

Mechanics MS01 guards burst contention and used to pin four exact totals. It now reads
`trace.contention` off the scorer's trace option and asserts it is zero for greedy-1 teams and
negative for a dual-greedy one.

Sweeping tests should carry an anti-vacuity count — `assert(checked > 50, …)` — and comparisons
must be **siloed per boss**, never by best-score-across-bosses. See
[reading scores](../engine/reading-scores.md#scores-are-only-comparable-within-a-boss).

### Compare pairs that differ in exactly one unit

A complaint usually arrives as "team A should beat team B", and A and B often differ in two
slots. That phrasing is fine for a bug report and useless as a test, because a failure cannot
tell you which swap caused it.

Rankings RS20 came straight from a complaint reading "Jane/Viv/Yuzuha should be better than
Nangong/Aria/Jane", which swaps Vivian → Aria **and** Yuzuha → Nangong. It became
`Jane/Vivian/Yuzuha` against `Nangong/Jane/Vivian`, isolating the Yuzuha → Nangong swap the
complaint was actually about.

### Favour correct ordering over margins

When a margin and an ordering pull against the same constant, relax the margin and note why in
the test comment. See [guiding principles](../notes/guiding-principles.md#favour-correct-ordering-over-margins).

## Related

* [Measuring a change](measuring-a-change.md) — why a green suite is not evidence that a change
  did what you intended.
* [CLI reference](cli-reference.md)
