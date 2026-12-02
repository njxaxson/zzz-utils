# Status

Current state only. Everything here is measured, not remembered — if you change the engine,
re-run the commands and update the numbers.

**Keep this file short.** It is a status report, not a history. Anything that describes a past
change belongs in [CHANGELOG.md](CHANGELOG.md); anything that explains a settled ruling belongs
in [notes/adjudications.md](notes/adjudications.md) behind a tag.

**Last verified:** 2026-12-02, after SCORE-178 (Trigger stand-ins [BUFF-19], Seed's attacker need [SCAL-10], Evelyn dominant). Before that: SCORE-175 (Robin `damage.aftershock` 1, Nightmare armorer 0), then the SCORE-173 round (rupture no-fuss 50, rupture target 394, Marionettes attack +1, Kafka implied disorder need, off-element waiver a fifth, −1 rating −14%, Excellent cutoff 353.0), then SCORE-168 (AoD synergy 35, favored +22/+6/+2). Before that: SCORE-174 round two (recovery stacking, Sunbringer greedy 2). Earlier this round: element rate 0.08 [ELEM-01], +2 at 10%, half off-element waiver [SHILL-03], calibration targets anomaly 420 / armorer 405 [CAL-05]. Band cutoffs checked and kept deliberately. Rankings TEST 94 re-specified by the owner (per-boss assertions instead of a median).

## Test status

| Suite | State |
|----|----|
| mechanics | **66 pass, 0 fail**, exits 0. `KNOWN_RED` empty. TEST 63 pins the dominant clash [SCAL-09]; TEST 64 pins the shill rating semantics and the off-element waiver [SHILL-02] [SHILL-03]; TEST 66 pins Seed's attacker need [SCAL-10] |
| rankings | **116 pass, 0 fail**, exits 0. **No failures; `KNOWN_RED` is empty.** TEST 94 re-specified (owner, 2026-11-25): AoD over Alice everywhere, level with Miyabi on equal footing, under Remielle on average and on >75% of bosses. TEST 112 and 115 encode owner acceptances (2026-11-25); TEST 117 pins Seed + Cissia Great on Typhon (SCORE-178) |
| recommendations | **55 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| plan | **8 pass, 0 fail** |
| bucketing | **10 pass, 0 fail**, exits 0. The search is exact ([BUCK-04], SCORE-159); TEST 10 pins it. TEST 9 pins Ju Fufu going to Yixuan while YSG backfills with Astra; TEST 8 pins Norma's routing [SCAL-07] |
| cohesion fixture | **12/12** owner judgements hold |
| calibration freshness | both files match the current engine/data fingerprint **and** the current `pools` map |
| calibration certification | **CERTIFIED** — 0 within-archetype rank inversions across 82 (boss × archetype) groups and 108,008 teams |

```bash
node test-mechanics.mjs && node test-rankings.mjs && node test-recommendations.mjs && node test-plan.mjs && node test-bucketing.mjs && node test-cohesion.mjs
node generate-calibration.mjs --check && node generate-calibration.mjs --check --preview
node calibration-check.mjs
```

All three `KNOWN_RED` maps (mechanics, rankings, recommendations) are empty. See [the verification loop](tooling/verification-loop.md) for
why an empty map still matters, and why a green suite is not evidence on its own.

## Release review (boss walks)

* **Full review of top teams and archetypes per boss** (owner, 2026-11-17). The 3.4 burst re-tag,
  the free-chain and chain-buff repricing, and the tier moves have shifted most of the corpus, so
  every boss's top teams and archetype order need an eyeball pass once the ladder work settles.
  **Done 2026-11-23:** three walks (notes in `matchups/top-teams-review.md`, gitignored). Final walk
  verdict: good enough for release. Its flags are filed as SCORE-166 to SCORE-170, all after release.
  **Post-shill-round walk done 2026-11-26** (same log). 15 boards approved; problem boards are
  Marionettes, Typhon, Thrall (revisit), Nightmare, Horizon and Revenant. Filed SCORE-172, -173 and
  -174; updated SCORE-167, -168, -169 and -171.
  **Delta walk done 2026-11-30** (same log; prep in `matchups/walk-prep-2026-11-30/`). The 12 boards that
  moved materially were walked and approved; the other 9 were glanced at or skipped and approved. Filed
  SCORE-178, -179 and -180, all deferred by the owner (SCORE-178 un-deferred 2026-12-01, resolved 2026-12-02). Nothing open blocks the release.

## Open

| Issue | Priority | State |
|----|----|----|
| — | | None. SCORE-178 resolved 2026-12-02 |

## Deferred

Fifteen. Known, understood, and deliberately not being chased.

| Issue | Priority | Why it is parked |
|----|----|----|
| [Sub-DPS tier halved beside a same-type carry](issues/deferred/SCORE-016-HIGH-sub-dps-tier-is-halved-beside-a-same-type-carry.md) | high | Wide blast radius; post-release |
| [Nangong/Miyabi/Yuzuha Excellent on Fiend, over Nangong/Alice/Yuzuha (SCORE-179)](issues/deferred/SCORE-179-HIGH-miyabi-excellent-on-fiend-over-alice.md) | high | Owner, 2026-11-30 walk: needs fixing, deferred. Miyabi 354.4 vs Alice 354.2, 1.4 over the line |
| [Aria out-vortexes Promeia on Horizon (SCORE-176)](issues/deferred/SCORE-176-MEDIUM-aria-out-vortexes-promeia-on-horizon.md) | medium | Owner, 2026-11-29: a problem for another time. Aria +107 vortex vs Promeia +50 on the boss built for Promeia |
| [Crit damage buffs look overpriced](issues/deferred/SCORE-150-MEDIUM-crit-damage-buff-looks-overpriced.md) | medium | Owner: not now; a candidate reprice and possibly a foundational correction lever |
| [Neutral and avoided verdicts use different mechanisms](issues/deferred/SCORE-144-MEDIUM-intended-neutral-avoided-use-different-mechanisms.md) | medium | A cohesion ceiling for one, a flat −40 for the other; explained in [TWM-03] but not yet justified |
| [Velina and Vivian unnamed beside a T1 partner off banner](issues/deferred/PULL-014-LOW-velina-and-vivian-hidden-beside-a-t1-partner-off-banner.md) | low | Banner-T0 covers Velina today; the [GAP-06] threshold touches every anomaly roster |
| [Velina listed only as a Wind fallback](issues/deferred/PULL-011-LOW-velina-listed-only-as-a-wind-fallback.md) | low | No verdict depends on it now |
| [Starlight Billy edges Severian on Thrall (SCORE-177)](issues/deferred/SCORE-177-LOW-starlight-billy-edges-severian-on-thrall.md) | low | Owner, 2026-11-29: same band (394 vs 392), not a priority |
| [Burnice/Remielle/Velina Good on Pompey under preview calibration (SCORE-182)](issues/deferred/SCORE-182-LOW-burnice-remielle-velina-good-on-pompey-in-preview.md) | low | Owner, 2026-12-02: deserves Great; Great live (318.94), Good in preview (317.91); the cutoff can't move (Trigger/Orphie/SAnby on Sweeper, 317.96) |
| [Komano gets no rupture no-fuss credit (SCORE-180)](issues/deferred/SCORE-180-LOW-komano-gets-no-rupture-no-fuss-credit.md) | low | Owner, 2026-11-30 walk: tier gate by design (T2+ gets 0); investigate a taper later |
| [Walk notes: Pyrois, YSG on Solo, Sunbringer on Thrall, Seed on Nightmare (SCORE-181)](issues/deferred/SCORE-181-LOW-walk-notes-pyrois-ysg-sunbringer-seed.md) | low | Owner, 2026-11-30 walk: observations on approved boards, not issues |
| [Ye Shunguang under-paid on veils](issues/deferred/SCORE-142-LOW-ye-shunguang-underpaid-four-points-on-veils.md) | low | One pair type, about four points, in the safe direction |
| [`utility.kaleidoscope` is read only by the UI](issues/deferred/ENG-010-LOW-kaleidoscope-is-read-only-by-the-ui.md) | low | Only a support declares it, so no fixture could tell a fix from a no-op |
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
