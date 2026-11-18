# Status

Current state only. Everything here is measured, not remembered — if you change the engine,
re-run the commands and update the numbers.

**Keep this file short.** It is a status report, not a history. Anything that describes a past
change belongs in [CHANGELOG.md](CHANGELOG.md); anything that explains a settled ruling belongs
in [notes/adjudications.md](notes/adjudications.md) behind a tag.

**Last verified:** 2026-11-17, after the ether-veil gating factor ([TWM-04]), Severian's wind buff at 6, and SCORE-161 closed.

## Test status

| Suite | State |
|----|----|
| mechanics | **60 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| rankings | **105 pass, 4 fail**, exits 1. **TEST 95** fails on Scorched Horizon only: Norma/Sev/Sunna takes the boss crit-damage debuff (−32), so both Astra lines sit above it; awaits the owner. **TEST 61** is parked by the owner (free-chain fallout, [SCORE-156](issues/open/high-free-chains-undercredited-without-declared-chain-scaling.md)). **TEST 96** red pending [SCORE-160](issues/open/medium-miyabi-astra-yuzuha-rates-ok-on-bringer.md). `KNOWN_RED`: **TEST 94** (Angels of Delusion margin, owned by **this** 3.4 work; to be re-aligned after SCORE-158, SCORE-160, SCORE-157 and probably SCORE-159 are settled, owner 2026-11-17) |
| recommendations | **55 pass, 0 fail**, exits 0. `KNOWN_RED` empty |
| plan | **8 pass, 0 fail** |
| bucketing | **7 pass, 2 fail**. **TEST 9** (new, owner spec) is red: Astra does go to Lighter/Evelyn, but YSG backfills with Nicole (raw 420.2) rather than Trigger (417.6), because the stunner-beside-stunless slot cost (×0.959) outweighs Trigger's tier and stun edge; awaits the owner. TEST 4 red again: the top-20 cut bug ([SCORE-159](issues/open/high-bucketing-top-20-cut-strands-aria-beside-nicole.md)) resurfaced as Aria's and Phoenix's scores rose. TEST 8 pins Norma's routing [SCAL-07] |
| cohesion fixture | **12/12** owner judgements hold |
| calibration freshness | both files match the current engine/data fingerprint **and** the current `pools` map |
| calibration certification | **CERTIFIED** — 0 within-archetype rank inversions across 67 (boss × archetype) groups and 84,162 teams |

```bash
node test-mechanics.mjs && node test-rankings.mjs && node test-recommendations.mjs && node test-plan.mjs && node test-bucketing.mjs && node test-cohesion.mjs
node generate-calibration.mjs --check && node generate-calibration.mjs --check --preview
node calibration-check.mjs
```

Rankings `KNOWN_RED` holds TEST 94 (the AoD margin, fixed last in the 3.4 sequence); the mechanics and recommendations maps are empty. See [the verification loop](tooling/verification-loop.md) for
why an empty map still matters, and why a green suite is not evidence on its own.

## Before the 3.4 release

* **Full review of top teams and archetypes per boss** (owner, 2026-11-17). The 3.4 burst re-tag,
  the free-chain and chain-buff repricing, and the tier moves have shifted most of the corpus, so
  every boss's top teams and archetype order need an eyeball pass once the ladder work settles.

## Open

| Issue | Priority |
|----|----|
| [Free chains pay almost nothing unless the carry declares `scaling.chains`](issues/open/high-free-chains-undercredited-without-declared-chain-scaling.md) | high |
| [Ju Fufu beats Norma and Dialyn on almost every modern conventional attacker](issues/open/high-ju-fufu-may-be-overcredited-on-conventional-attackers.md) | high |
| [The top-20 team cut prunes the best Deadly Assault allocation](issues/open/high-bucketing-top-20-cut-strands-aria-beside-nicole.md) | high |
| [Norma's own chain damage is never credited as sub-DPS output](issues/open/medium-norma-chain-damage-not-credited-as-sub-dps-output.md) | medium |
| [Miyabi/Astra/Yuzuha rates OK on Bringer, against the "at least Good" ruling](issues/open/medium-miyabi-astra-yuzuha-rates-ok-on-bringer.md) | medium |

## Deferred

Twelve. Known, understood, and deliberately not being chased.

| Issue | Priority | Why it is parked |
|----|----|----|
| [Sub-DPS tier halved beside a same-type carry](issues/deferred/high-sub-dps-tier-is-halved-beside-a-same-type-carry.md) | high | Wide blast radius; post-release |
| [Crit damage buffs look overpriced](issues/deferred/medium-crit-damage-buff-looks-overpriced.md) | medium | Owner: not now; a candidate reprice and possibly a foundational correction lever |
| [Neutral and avoided verdicts use different mechanisms](issues/deferred/medium-intended-neutral-avoided-use-different-mechanisms.md) | medium | A cohesion ceiling for one, a flat −40 for the other; explained in [TWM-03] but not yet justified |
| [Alice's polarity surplus is cut by buildup debuffs](issues/deferred/low-alice-polarity-surplus-is-cut-by-buildup-debuffs.md) | low | Revenant resists physical, so strict mode never reaches it |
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
