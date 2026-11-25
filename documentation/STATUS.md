# Status

Current state only. Everything here is measured, not remembered — if you change the engine,
re-run the commands and update the numbers.

**Keep this file short.** It is a status report, not a history. Anything that describes a past
change belongs in [CHANGELOG.md](CHANGELOG.md); anything that explains a settled ruling belongs
in [notes/adjudications.md](notes/adjudications.md) behind a tag.

**Last verified:** 2026-11-25 on `post34`, after phase 2 of the nuanced-archetype-shill round (shill ratings scored through a proportional factor [SHILL-02]). **Mid-round: rankings is red by design until the fit (phase 3) and the calibration work (phase 5).**

## Test status

| Suite | State |
|----|----|
| mechanics | **62 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| rankings | **110 pass, 5 fail**, exits 1. `KNOWN_RED` is empty (the failures are deliberately not listed). Red pending the shill fit and calibration phases: TEST 100 (NMY on Revenant Great, not top band), 101 (UCC Promeia/Remielle/Velina 0.3 under Dialyn/Norma/Hugo), 112 (Thrall: Starlight Billy passes Sigrid), 115 (Claret on UCC 352.5, 0.8 under Excellent), 116 (Pompey: Phoenix under Evelyn, SCORE-165) |
| recommendations | **55 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| plan | **8 pass, 0 fail** |
| bucketing | **10 pass, 0 fail**, exits 0. The search is exact ([BUCK-04], SCORE-159); TEST 10 pins it. TEST 9 pins Ju Fufu going to Yixuan while YSG backfills with Astra; TEST 8 pins Norma's routing [SCAL-07] |
| cohesion fixture | **12/12** owner judgements hold |
| calibration freshness | both files match the current engine/data fingerprint **and** the current `pools` map |
| calibration certification | **CERTIFIED** — 0 within-archetype rank inversions across 82 (boss × archetype) groups and 107,915 teams |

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
  **Done 2026-11-23:** three walks (notes in `matchups/top-teams-review.md`, gitignored). Final walk
  verdict: good enough for release. Its flags are filed as SCORE-166 to SCORE-170, all after release.
* **Tier notes changes** (owner, 2026-11-22). [CONFIRM: which entries]

## Open

| Issue | Priority | State |
|----|----|----|
| [Calibration sets every archetype's ceiling equal (SCORE-165)](issues/open/SCORE-165-HIGH-phoenix-only-level-with-evelyn-on-pompey.md) | high | After release (owner); the Blasphemer `shillIntensity: 5` escape hatch rides on it |
| [Kafka's teams too low on Typhon and Sweeper (SCORE-166)](issues/open/SCORE-166-HIGH-kafka-teams-under-excellent-on-typhon.md) | high | After 3.4.1, before Kafka ships in the second half (owner) |
| [Claret only OK on Nightmare (SCORE-167)](issues/open/SCORE-167-HIGH-claret-only-ok-on-nightmare.md) | high | After release (owner) |
| [Full AoD too high on Horizon (SCORE-168)](issues/open/SCORE-168-MEDIUM-full-aod-too-high-on-horizon.md) | medium | After release (owner) |
| [Sunbringer overcredited on Revenant (SCORE-169)](issues/open/SCORE-169-MEDIUM-sunbringer-overcredited-on-revenant.md) | medium | After release (owner) |
| [Seed pairs with attackers she should not (SCORE-170)](issues/open/SCORE-170-MEDIUM-seed-pairs-with-attackers-she-should-not.md) | medium | After release (owner) |

## Deferred

Thirteen. Known, understood, and deliberately not being chased.

| Issue | Priority | Why it is parked |
|----|----|----|
| [Shill and anti are flat raw terms (SCORE-163)](issues/deferred/SCORE-163-HIGH-priest-pays-rupture-a-flat-8-for-its-shill.md) | high | Right direction, too risky before 3.4; the rupture no-fuss stopgap MUST be revisited with it |
| [Sub-DPS tier halved beside a same-type carry](issues/deferred/SCORE-016-HIGH-sub-dps-tier-is-halved-beside-a-same-type-carry.md) | high | Wide blast radius; post-release |
| [Promeia/Remielle/Velina Good on Revenant (SCORE-164)](issues/deferred/SCORE-164-MEDIUM-promeia-remielle-velina-rates-good-on-revenant.md) | medium | Owner to test in game whether this team is genuinely Good there |
| [Crit damage buffs look overpriced](issues/deferred/SCORE-150-MEDIUM-crit-damage-buff-looks-overpriced.md) | medium | Owner: not now; a candidate reprice and possibly a foundational correction lever |
| [Neutral and avoided verdicts use different mechanisms](issues/deferred/SCORE-144-MEDIUM-intended-neutral-avoided-use-different-mechanisms.md) | medium | A cohesion ceiling for one, a flat −40 for the other; explained in [TWM-03] but not yet justified |
| [Velina and Vivian unnamed beside a T1 partner off banner](issues/deferred/PULL-014-LOW-velina-and-vivian-hidden-beside-a-t1-partner-off-banner.md) | low | Banner-T0 covers Velina today; the [GAP-06] threshold touches every anomaly roster |
| [Velina listed only as a Wind fallback](issues/deferred/PULL-011-LOW-velina-listed-only-as-a-wind-fallback.md) | low | No verdict depends on it now |
| [Greed value-scaling cannot be tested](issues/deferred/SCORE-141-LOW-greed-value-scaling-cannot-be-tested-on-todays-roster.md) | low | No fixture can distinguish it until a `greedy: 2` unit exists |
| [Ye Shunguang under-paid on veils](issues/deferred/SCORE-142-LOW-ye-shunguang-underpaid-four-points-on-veils.md) | low | One pair type, about four points, in the safe direction |
| [`utility.kaleidoscope` is read only by the UI](issues/deferred/ENG-010-LOW-kaleidoscope-is-read-only-by-the-ui.md) | low | Only a support declares it, so no fixture could tell a fix from a no-op |
| [Zhao avoids every rupture carry](issues/deferred/SCORE-145-LOW-zhao-avoids-every-rupture-carry.md) | low | Owner-deferred, not yet measured; probably should not avoid them, and follows the Soukaku `rupture:!ice` change |
| [The `ultimate:double` weight is discarded](issues/deferred/ENG-011-LOW-ultimate-double-weight-is-discarded.md) | low | Every declarer means the same thing, so grading it would move nothing |
| [Enhanced credit ignores unmet scaling](issues/deferred/SCORE-155-LOW-enhanced-credit-ignores-unmet-scaling.md) | low | Owner: likely too big an impact for now (nine carries); reassess after the next release |

`issues/resolved/` is **gitignored**: closing an issue means moving its file there for the owner
to read and delete when ready, not deleting it yourself. See [the issue system](issues/README.md).

## Reading a number

The engine returns **raw**; anything comparing archetypes reads **calibrated**. Check which one
you are holding — see [reading scores](engine/reading-scores.md) for the scales and the strength
labels, and [calibration](engine/calibration.md) for the anchors.

## What shipped last

See the top of [CHANGELOG.md](CHANGELOG.md).
