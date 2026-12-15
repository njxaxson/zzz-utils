# Status

Current state only, measured not remembered: if you change the engine, re-run the commands and
update the numbers. Past changes go in [CHANGELOG.md](CHANGELOG.md); rulings in
[adjudications](notes/adjudications.md).

**Last verified:** 2026-12-15, after the PULL-016 fixes.

## Test status

| Suite | State |
|----|----|
| mechanics | **66 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| rankings | **118 pass, 0 fail**, exits 0. `KNOWN_RED` empty. TESTs 112 and 115 encode owner acceptances |
| recommendations | **67 pass, 1 known red** (TEST 71, PULL-027), exits 0 |
| plan | **8 pass, 0 fail** |
| bucketing | **10 pass, 0 fail**, exits 0 |
| cohesion fixture | **12/12** owner judgements hold |
| calibration freshness | both files match the current engine/data fingerprint **and** the current `pools` map |
| calibration certification | **CERTIFIED**: 0 within-archetype rank inversions |

```bash
node test-mechanics.mjs && node test-rankings.mjs && node test-recommendations.mjs && node test-plan.mjs && node test-bucketing.mjs && node test-cohesion.mjs
node generate-calibration.mjs --check && node generate-calibration.mjs --check --preview
node calibration-check.mjs
node documentation/doc-lint.mjs
```

Mechanics and rankings `KNOWN_RED` maps are empty; recommendations lists TEST 71. See [the verification loop](tooling/verification-loop.md)
for why an empty map still matters.

## Release review

Boss walks for 3.4 are done and approved (log: `matchups/top-teams-review.md`, gitignored).
Nothing open blocks the release.

## Open

* **Pull Recommendations community review** ([PULL-016](issues/open/PULL-016-HIGH-community-review-eight-pull-recommendations-read-as-wrong.md)):
  eight complaints plus PULL-025 and PULL-026. All have fixes in place awaiting owner verification;
  PULL-021's second-stunner question waits on an owner ruling.

* **Pull candidates chosen by fit disagree with the scorer** ([PULL-027](issues/open/PULL-027-HIGH-pull-candidates-chosen-by-fit-disagree-with-the-scorer.md)):
  pinned by [scenario rows](recommendations/scenario-tables.md); waits on an owner design call.

## Deferred

Known, understood, and deliberately not being chased.

| Issue | Priority | Why it is parked |
|----|----|----|
| [Sub-DPS tier halved beside a same-type carry](issues/deferred/SCORE-016-HIGH-sub-dps-tier-is-halved-beside-a-same-type-carry.md) | high | Wide blast radius; post-release |
| [Nangong/Miyabi/Yuzuha Excellent on Fiend, over Nangong/Alice/Yuzuha (SCORE-179)](issues/deferred/SCORE-179-HIGH-miyabi-excellent-on-fiend-over-alice.md) | high | Owner: needs fixing, deferred. Miyabi sits just over the Excellent line, a hair above Alice |
| [Aria out-vortexes Promeia on Horizon (SCORE-176)](issues/deferred/SCORE-176-MEDIUM-aria-out-vortexes-promeia-on-horizon.md) | medium | Owner: a problem for another time |
| [Sigrid, Yixuan, YSG, Severian inherit `scaling.cd` 2, not 3 (SCORE-183)](issues/deferred/SCORE-183-MEDIUM-sigrid-yixuan-ysg-inherit-crit-scaling-2-not-3.md) | medium | Owner: filed as deferred |
| [Crit damage buffs look overpriced](issues/deferred/SCORE-150-MEDIUM-crit-damage-buff-looks-overpriced.md) | medium | Owner: not now; a candidate reprice |
| [Neutral and avoided verdicts use different mechanisms](issues/deferred/SCORE-144-MEDIUM-intended-neutral-avoided-use-different-mechanisms.md) | medium | Explained in [TWM-03] but not yet justified |
| [Velina and Vivian unnamed beside a T1 partner off banner](issues/deferred/PULL-014-LOW-velina-and-vivian-hidden-beside-a-t1-partner-off-banner.md) | low | The [GAP-06] threshold touches every anomaly roster |
| [Velina listed only as a Wind fallback](issues/deferred/PULL-011-LOW-velina-listed-only-as-a-wind-fallback.md) | low | No verdict depends on it now |
| [Starlight Billy edges Severian on Thrall (SCORE-177)](issues/deferred/SCORE-177-LOW-starlight-billy-edges-severian-on-thrall.md) | low | Owner: same band, not a priority |
| [Burnice/Remielle/Velina Good on Pompey under preview calibration (SCORE-182)](issues/deferred/SCORE-182-LOW-burnice-remielle-velina-good-on-pompey-in-preview.md) | low | Owner: deserves Great; the cutoff can't move without promoting Trigger/Orphie/SAnby on Sweeper |
| [Walk notes: Pyrois, YSG on Solo, Sunbringer on Thrall, Seed on Nightmare (SCORE-181)](issues/deferred/SCORE-181-LOW-walk-notes-pyrois-ysg-sunbringer-seed.md) | low | Observations on approved boards, not issues |
| [Ye Shunguang under-paid on veils](issues/deferred/SCORE-142-LOW-ye-shunguang-underpaid-four-points-on-veils.md) | low | One pair type, small, in the safe direction |
| [`utility.kaleidoscope` is read only by the UI](issues/deferred/ENG-010-LOW-kaleidoscope-is-read-only-by-the-ui.md) | low | No fixture could tell a fix from a no-op |
| [The `ultimate:double` weight is discarded](issues/deferred/ENG-011-LOW-ultimate-double-weight-is-discarded.md) | low | Grading it would move nothing |
| [Enhanced credit ignores unmet scaling](issues/deferred/SCORE-155-LOW-enhanced-credit-ignores-unmet-scaling.md) | low | Owner: likely too big an impact for now |

`issues/resolved/` is **gitignored**: closing an issue means moving its file there, not deleting
it. See [the issue system](issues/README.md).

## Reading a number

The engine returns **raw**; anything comparing archetypes reads **calibrated**. See
[reading scores](engine/reading-scores.md) and [calibration](engine/calibration.md).
