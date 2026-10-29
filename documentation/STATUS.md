# Status

Current state only. Everything here is measured, not remembered — if you change the engine,
re-run the commands and update the numbers.

**Keep this file short.** It is a status report, not a history. Anything that describes a past
change belongs in [CHANGELOG.md](CHANGELOG.md); anything that explains a settled ruling belongs
in [notes/adjudications.md](notes/adjudications.md) behind a tag.

**Last verified:** 2026-10-29.

## Test status

| Suite | State |
|----|----|
| mechanics | **53 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| rankings | **103 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| recommendations | **55 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| bucketing | **14 pass, 0 fail** |
| cohesion fixture | **11/11** owner judgements hold |
| calibration freshness | both files match the current engine/data fingerprint **and** the current `pools` map |
| calibration certification | **CERTIFIED** — 0 within-archetype rank inversions across 67 (boss × archetype) groups and 77,916 teams |

```bash
node test-mechanics.mjs && node test-rankings.mjs && node test-recommendations.mjs && node test-bucketing.mjs && node cohesion-fixture.mjs
node generate-calibration.mjs --check && node generate-calibration.mjs --check --preview
node calibration-check.mjs
```

All three `KNOWN_RED` maps are empty — there are no known disagreements between the engine and
the owner's playtested orderings. See [the verification loop](tooling/verification-loop.md) for
why an empty map still matters, and why a green suite is not evidence on its own.

## Open

None.

## Deferred

Eleven. Known, understood, and deliberately not being chased.

| Issue | Priority | Why it is parked |
|----|----|----|
| [Sub-DPS tier halved beside a same-type carry](issues/deferred/high-sub-dps-tier-is-halved-beside-a-same-type-carry.md) | high | Wide blast radius; post-release |
| [Neutral and avoided verdicts use different mechanisms](issues/deferred/medium-intended-neutral-avoided-use-different-mechanisms.md) | medium | A cohesion ceiling for one, a flat −40 for the other; explained in [TWM-03] but not yet justified |
| [Claret/Sunbringer outranks stunner/Sunbringer teams](issues/deferred/medium-claret-sunbringer-outranks-stunner-sunbringer-teams.md) | medium | 3.4 is in beta; four candidate levers written up, waiting for compositions to settle |
| [Vortex teams are not a pull-engine team shape](issues/deferred/medium-vortex-teams-are-not-a-shape-the-pull-engine-knows.md) | medium | A model addition; the banner-T0 rule covers today's case |
| [Alice's polarity surplus is cut by buildup debuffs](issues/deferred/low-alice-polarity-surplus-is-cut-by-buildup-debuffs.md) | low | Revenant resists physical, so strict mode never reaches it |
| [Velina listed only as a Wind fallback](issues/deferred/low-velina-listed-only-as-a-wind-fallback.md) | low | No verdict depends on it now |
| [Greed value-scaling cannot be tested](issues/deferred/low-greed-value-scaling-cannot-be-tested-on-todays-roster.md) | low | No fixture can distinguish it until a `greedy: 2` unit exists |
| [Ye Shunguang under-paid on veils](issues/deferred/low-ye-shunguang-underpaid-four-points-on-veils.md) | low | One pair type, about four points, in the safe direction |
| [`utility.kaleidoscope` is read only by the UI](issues/deferred/low-kaleidoscope-is-read-only-by-the-ui.md) | low | Only a support declares it, so no fixture could tell a fix from a no-op |
| [Zhao avoids every rupture carry](issues/deferred/low-zhao-avoids-every-rupture-carry.md) | low | Owner-deferred, not yet measured; probably should not avoid them, and follows the Soukaku `rupture:!ice` change |
| [The `ultimate:double` weight is discarded](issues/deferred/low-ultimate-double-weight-is-discarded.md) | low | Every declarer means the same thing, so grading it would move nothing |

`issues/resolved/` is **gitignored**: closing an issue means moving its file there for the owner
to read and delete when ready, not deleting it yourself. See [the issue system](issues/README.md).

## Reading a number

The engine returns **raw**; anything comparing archetypes reads **calibrated**. Check which one
you are holding — see [reading scores](engine/reading-scores.md) for the scales and the strength
labels, and [calibration](engine/calibration.md) for the anchors.

## What shipped last

**Phoenix stops reading High beside Burnice/Velina/Remielle**, 2026-10-29 [GAP-07] [GAP-08].
Burnice beside an owned Velina now counts as the anomaly and fire carry, and the titled-T0 Depth
bypass lifts only the titled unit. 3,545 of the verdicts on 600 random rosters moved (3,513 down),
all predicted. A promoted carry covers only candidates with an assist no better than its own
[GAP-09], so evasive Grace no longer stands in for defensive anomaly carries.

**PULL-009: the partner ladder is data**, 2026-10-29 [CODEP-04]. `scaling.codependent` is one 0–3
pull ceiling for every unit (`0` = never recommended). Remielle's table is her spec, checked
against the old ladder on 4,096 rosters with no verdict changed. Phoenix is on the owner's
3/2/1/0 table, and SAnby gains a buff-consumer check [CODEP-05]. 0 score rows moved.

**SCORE-147: limited units sit out the defensive-assist rotation**, 2026-10-29 [DEFA-01]. The
requirement is now `min(R, rotation)` and only defensive units in the rotation count.
Grace/Remielle teams no longer pass Typhon, and Astra teams on 2-assist bosses need both partners
defensive. 482 rows became non-viable, with 0 exceptions to the prediction.

**Infernal Revenant mechanics**, 2026-10-22: `weak: ["cd"]` [WEAK-02] and `debuffs.buildup: 6`
[WEAK-03]. `Nangong/Miyabi/Yuzuha` 370.3 → 404.2 (#1); `Promeia/Remielle/Velina` 394.6 → 335.4
(#1 → #15). With it, Hugo stopped outranking Sigrid ([COMP-02], [BUFF-11], [WEAK-02] falloff): every
ice DPS but Ellen now beats Hugo on every boss (rankings TEST 101). Before that: SCORE-146.

Full history in [CHANGELOG.md](CHANGELOG.md).
