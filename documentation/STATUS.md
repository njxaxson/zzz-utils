# Status

Current state only. Everything here is measured, not remembered — if you change the engine,
re-run the commands and update the numbers.

**Keep this file short.** It is a status report, not a history. Anything that describes a past
change belongs in [CHANGELOG.md](CHANGELOG.md); anything that explains a settled ruling belongs
in [notes/adjudications.md](notes/adjudications.md) behind a tag.

**Last verified:** 2026-11-22, after Sunbringer's scar and greed [BURST-02], Knot of Rebirth, the Blasphemer escape hatch (SCORE-165) and one-way calibration pooling [CAL-04].

## Test status

| Suite | State |
|----|----|
| mechanics | **62 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| rankings | **115 pass, 0 fail**, exits 0. **No failures; `KNOWN_RED` is empty.** TEST 83 re-specified on best teams; TEST 114 pins Full AoD within a band of Yixuan on the Fiend; TEST 115 pins Claret Excellent on every electric-weak boss; TEST 116 pins the fire-boss ladders |
| recommendations | **55 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| plan | **8 pass, 0 fail** |
| bucketing | **10 pass, 0 fail**, exits 0. The search is exact ([BUCK-04], SCORE-159); TEST 10 pins it. TEST 9 pins Ju Fufu going to Yixuan while YSG backfills with Astra; TEST 8 pins Norma's routing [SCAL-07] |
| cohesion fixture | **12/12** owner judgements hold |
| calibration freshness | both files match the current engine/data fingerprint **and** the current `pools` map |
| calibration certification | **CERTIFIED** — 0 within-archetype rank inversions across 74 (boss × archetype) groups and 93,801 teams |

```bash
node test-mechanics.mjs && node test-rankings.mjs && node test-recommendations.mjs && node test-plan.mjs && node test-bucketing.mjs && node test-cohesion.mjs
node generate-calibration.mjs --check && node generate-calibration.mjs --check --preview
node calibration-check.mjs
```

All three `KNOWN_RED` maps (mechanics, rankings, recommendations) are empty. See [the verification loop](tooling/verification-loop.md) for
why an empty map still matters, and why a green suite is not evidence on its own.

## Before the 3.4 release

* **Full review of top teams and archetypes per boss** (owner, 2026-11-17). The 3.4 burst re-tag,
  the free-chain and chain-buff repricing, and the tier moves have shifted most of the corpus, so
  every boss's top teams and archetype order need an eyeball pass once the ladder work settles.
  Two walks done (notes in `matchups/top-teams-review.md`, gitignored); every flag is fixed, adjudicated
  or deferred. A last look at the boards moved since then (one-way pooling, Sunbringer) is optional.
* **Tier notes changes** (owner, 2026-11-22). [CONFIRM: which entries]

## Open

| Issue | Priority | State |
|----|----|----|
| [Calibration sets every archetype's ceiling equal (SCORE-165)](issues/open/high-phoenix-only-level-with-evelyn-on-pompey.md) | high | After release (owner); the Blasphemer `shillIntensity: 5` escape hatch rides on it |

## Deferred

Thirteen. Known, understood, and deliberately not being chased.

| Issue | Priority | Why it is parked |
|----|----|----|
| [Shill and anti are flat raw terms (SCORE-163)](issues/deferred/high-priest-pays-rupture-a-flat-8-for-its-shill.md) | high | Right direction, too risky before 3.4; the rupture no-fuss stopgap MUST be revisited with it |
| [Sub-DPS tier halved beside a same-type carry](issues/deferred/high-sub-dps-tier-is-halved-beside-a-same-type-carry.md) | high | Wide blast radius; post-release |
| [Promeia/Remielle/Velina Good on Revenant (SCORE-164)](issues/deferred/medium-promeia-remielle-velina-rates-good-on-revenant.md) | medium | Owner to test in game whether this team is genuinely Good there |
| [Crit damage buffs look overpriced](issues/deferred/medium-crit-damage-buff-looks-overpriced.md) | medium | Owner: not now; a candidate reprice and possibly a foundational correction lever |
| [Neutral and avoided verdicts use different mechanisms](issues/deferred/medium-intended-neutral-avoided-use-different-mechanisms.md) | medium | A cohesion ceiling for one, a flat −40 for the other; explained in [TWM-03] but not yet justified |
| [Velina and Vivian unnamed beside a T1 partner off banner](issues/deferred/low-velina-and-vivian-hidden-beside-a-t1-partner-off-banner.md) | low | Banner-T0 covers Velina today; the [GAP-06] threshold touches every anomaly roster |
| [Velina listed only as a Wind fallback](issues/deferred/low-velina-listed-only-as-a-wind-fallback.md) | low | No verdict depends on it now |
| [Greed value-scaling cannot be tested](issues/deferred/low-greed-value-scaling-cannot-be-tested-on-todays-roster.md) | low | No fixture can distinguish it until a `greedy: 2` unit exists |
| [Ye Shunguang under-paid on veils](issues/deferred/low-ye-shunguang-underpaid-four-points-on-veils.md) | low | One pair type, about four points, in the safe direction |
| [`utility.kaleidoscope` is read only by the UI](issues/deferred/low-kaleidoscope-is-read-only-by-the-ui.md) | low | Only a support declares it, so no fixture could tell a fix from a no-op |
| [Zhao avoids every rupture carry](issues/deferred/low-zhao-avoids-every-rupture-carry.md) | low | Owner-deferred, not yet measured; probably should not avoid them, and follows the Soukaku `rupture:!ice` change |
| [The `ultimate:double` weight is discarded](issues/deferred/low-ultimate-double-weight-is-discarded.md) | low | Every declarer means the same thing, so grading it would move nothing |
| [Enhanced credit ignores unmet scaling](issues/deferred/low-enhanced-credit-ignores-unmet-scaling.md) | low | Owner: likely too big an impact for now (nine carries); reassess after the next release |

`issues/resolved/` is **gitignored**: closing an issue means moving its file there for the owner
to read and delete when ready, not deleting it yourself. See [the issue system](issues/README.md).

## Reading a number

The engine returns **raw**; anything comparing archetypes reads **calibrated**. Check which one
you are holding — see [reading scores](engine/reading-scores.md) for the scales and the strength
labels, and [calibration](engine/calibration.md) for the anchors.

## What shipped last

See the top of [CHANGELOG.md](CHANGELOG.md).
