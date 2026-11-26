# Status

Current state only. Everything here is measured, not remembered — if you change the engine,
re-run the commands and update the numbers.

**Keep this file short.** It is a status report, not a history. Anything that describes a past
change belongs in [CHANGELOG.md](CHANGELOG.md); anything that explains a settled ruling belongs
in [notes/adjudications.md](notes/adjudications.md) behind a tag.

**Last verified:** 2026-11-25 on `post34`, during the nuanced-archetype-shill round, after the element re-fit: element rate 0.08 [ELEM-01], +2 at 10%, half off-element waiver [SHILL-03], calibration targets anomaly 420 / armorer 405 [CAL-05]. Band cutoffs checked and kept deliberately. Rankings TEST 94 re-specified by the owner (per-boss assertions instead of a median).

## Test status

| Suite | State |
|----|----|
| mechanics | **64 pass, 0 fail**, exits 0. `KNOWN_RED` empty. TEST 63 pins the dominant clash [SCAL-09]; TEST 64 pins the shill rating semantics and the off-element waiver [SHILL-02] [SHILL-03] |
| rankings | **115 pass, 0 fail**, exits 0. **No failures; `KNOWN_RED` is empty.** TEST 94 re-specified (owner, 2026-11-25): AoD over Alice everywhere, level with Miyabi on equal footing, under Remielle on average and on >75% of bosses. TEST 112 and 115 encode owner acceptances (2026-11-25) |
| recommendations | **55 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| plan | **8 pass, 0 fail** |
| bucketing | **10 pass, 0 fail**, exits 0. The search is exact ([BUCK-04], SCORE-159); TEST 10 pins it. TEST 9 pins Ju Fufu going to Yixuan while YSG backfills with Astra; TEST 8 pins Norma's routing [SCAL-07] |
| cohesion fixture | **12/12** owner judgements hold |
| calibration freshness | both files match the current engine/data fingerprint **and** the current `pools` map |
| calibration certification | **CERTIFIED** — 0 within-archetype rank inversions across 82 (boss × archetype) groups and 107,958 teams |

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
  **Post-shill-round walk done 2026-11-26** (same log). 15 boards approved; problem boards are
  Marionettes, Typhon, Thrall (revisit), Nightmare, Horizon and Revenant. Filed SCORE-172, -173 and
  -174; updated SCORE-167, -168, -169 and -171.
* **Tier notes changes** (owner, 2026-11-22). [CONFIRM: which entries]

## Open

| Issue | Priority | State |
|----|----|----|
| [Claret only OK on Nightmare (SCORE-167)](issues/open/SCORE-167-HIGH-claret-only-ok-on-nightmare.md) | high | After release (owner) |
| [Full AoD over the ideal Remielle teams on Horizon and Solo (SCORE-168)](issues/open/SCORE-168-MEDIUM-full-aod-too-high-on-horizon.md) | medium | Widened 2026-11-25 after the element re-fit; Sweeper may be legitimate |
| [Sigrid 20 under Yixuan on Marionettes; Yixuan over-credited (SCORE-172)](issues/open/SCORE-172-HIGH-sigrid-twenty-under-yixuan-on-marionettes.md) | high | Post-shill-round walk; rupture calibration rose, Yixuan over-credited (owner) |
| [On-element T0/T0.5 carries not Excellent on neutral bosses (SCORE-173)](issues/open/SCORE-173-HIGH-on-element-t0-carries-not-excellent-on-neutral-bosses.md) | high | Post-shill-round walk (Typhon: Severian, Kafka Great); owner: serious engine flaw |
| [Greedy-3 carries with recovery stunners over-credited (SCORE-174)](issues/open/SCORE-174-HIGH-greedy-carries-with-recovery-stunners-overcredited.md) | high | Owner hypothesis, post-shill-round walk; carries the Sunbringer over-credit (from SCORE-169/171), may explain SCORE-172 and the Miyabi lines. Next up |

## Deferred

Thirteen. Known, understood, and deliberately not being chased.

| Issue | Priority | Why it is parked |
|----|----|----|
| [Sub-DPS tier halved beside a same-type carry](issues/deferred/SCORE-016-HIGH-sub-dps-tier-is-halved-beside-a-same-type-carry.md) | high | Wide blast radius; post-release |
| [Crit damage buffs look overpriced](issues/deferred/SCORE-150-MEDIUM-crit-damage-buff-looks-overpriced.md) | medium | Owner: not now; a candidate reprice and possibly a foundational correction lever |
| [Neutral and avoided verdicts use different mechanisms](issues/deferred/SCORE-144-MEDIUM-intended-neutral-avoided-use-different-mechanisms.md) | medium | A cohesion ceiling for one, a flat −40 for the other; explained in [TWM-03] but not yet justified |
| [Velina and Vivian unnamed beside a T1 partner off banner](issues/deferred/PULL-014-LOW-velina-and-vivian-hidden-beside-a-t1-partner-off-banner.md) | low | Banner-T0 covers Velina today; the [GAP-06] threshold touches every anomaly roster |
| [Velina listed only as a Wind fallback](issues/deferred/PULL-011-LOW-velina-listed-only-as-a-wind-fallback.md) | low | No verdict depends on it now |
| [Greed value-scaling cannot be tested](issues/deferred/SCORE-141-LOW-greed-value-scaling-cannot-be-tested-on-todays-roster.md) | low | No fixture can distinguish it until a `greedy: 2` unit exists |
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
