# Archetype Calibration

Calibration is a **boundary transform**, not part of the engine. `calibrated = raw ×
factor[archetype]`, one factor per archetype.

The engine never sees `calibration.json` and never calibrates its own output.

## Why it exists

Anomaly has more mechanics than attack or rupture, so an anomaly team accumulates more scoring
events and ceilings far higher. That is a difference in how much there is to score, not in how
good the team is — see [reading scores](reading-scores.md).

**Calibration aligns each archetype's scale breadth, not its score.** The factor removes the
difference in *how much there is to score*, so one point means the same in every archetype. It
does **not** force every archetype onto the same score: an archetype whose average power really is
higher should land higher. That is what the per-archetype **target** expresses. Each archetype's
factor is fitted so its best teams land near its target: 400 by default, higher where the
archetype's power level really is higher [CAL-05].

It sits outside the scorer on purpose. Inside it, regenerating anchors from a score dump would
be a fixed-point problem (the anchors would change the scores they are fitted to), and the
suites' absolute thresholds would stop meaning anything.

## Why targets differ: power creep by recency (owner, 2026-11-25)

Archetypes don't age evenly. An archetype's power level is the level of the units that make it up,
and newer units are stronger.

* **Anomaly (420).** Season 3 brought a suite of powerful new anomaly mechanics: Velina's vortexes,
  Remielle's lumen and Luminize, and Phoenix's anomaly crit. They give anomaly teams a much higher
  ceiling than any other archetype.
* **Armorer (405, on attack's anchor).** Season 3 delivered Sunbringer and Claret deliberately
  overtuned relative to attack, their closest comparison.
  * **The overtuning.** Claret plays in the same T0/T0.5 band as Severian and Sigrid, so the two
    archetypes' best units are comparable.
  * **The dilution.** Attack's pool also carries a long tail of older and lower-tier units (Anton,
    Corin, and good Season 2 attackers like Seed who aren't quite at that level) that dilute the
    archetype's collective power. Armorer has no such tail.
  * **Result.** avg(armorers) > avg(attackers), so on attack's scale armorer sits slightly higher.
* **Rupture (394).** Rupture's ceiling is a Season 2 agent, so by the same principle it sits below the 400
  default (owner, 2026-11-26, at 385). Raised to 394 on 2026-11-29 together with the rupture no-fuss credit
  [COMP-05].
* **Attack and rupture (400)** take the default.

The specific values are sized against owner-pinned orderings; the numbers are in the code note below.
**When the meta moves** (a new season, new units in an archetype, older units falling off), revisit
the targets. They are a statement about power levels, not a fit, and nothing re-derives them
automatically.

## How the anchor is chosen

An archetype's anchor is the mean of its global top-K teams, **excluding any team that contains
one of that boss's `favored` units**. A shill-forced score like Miyabi on Sacrifice Bringer is
not earned strength. Three other anchoring schemes looked obviously right and failed. They are
recorded in [known pitfalls](../notes/known-pitfalls.md).

**The objective is p85 on the synthetic neutral boss**, not the whole distribution. That depth
is high enough that the teams are plausible single-archetype builds and low enough that it isn't
the ceiling again, and the neutral boss has no shill to confound it. Comparable teams there land
within a few percent of each other across archetypes, and the matchup signal survives on shill
bosses.

**The certification is trivially true, which is what makes it a good trap.** A positive
constant can't reorder a group. So any within-archetype inversion means a clamp, a per-boss term
leaking into a factor, rounding applied to the result rather than the factor, or a mislabelled
archetype.

**A per-agent ladder only moves where it mixes archetypes.** That's why `rankings.js` stays raw.

## What it deliberately is not

**Not per-boss.** A per-boss factor would erase exactly the boss-matchup signal the engine
exists to produce. The multiplier is global, so an anomaly team still climbs on an anomaly-shill
boss.

**Not non-linear.** A flat per-archetype scalar was chosen over a non-linear form, which is what
makes the next property true.

**Cannot reorder within an archetype.** A single multiplier applied to a whole archetype
preserves order inside it. That is the property `calibration-check.mjs` certifies, with zero
tolerance.

## Pooling: an archetype that does not anchor itself

An anchor is a top-K mean, so it measures an archetype's **ceiling**. With a dozen carries that
ceiling is set by the best of them and everyone else sits below it — which is the whole point, and
why a mid-tier attack carry scores 320 rather than 400.

With **one** carry the ceiling *is* that carry. The unit is pinned to the target by construction
and cannot score below it however good the competition is. That is not a smaller version of the
normal case; it is a different thing, and no amount of sample size fixes it. Armorer had 2,090
anchor-pool teams and exactly one carry.

`ARCHETYPE_POOLS` in `generate-calibration.mjs` names archetypes that give up their own anchor and
fold their scores into a host's pool instead:

```javascript
const ARCHETYPE_POOLS = { armorer: 'attack' };
```

Pooling is **one-way** [CAL-04]: a pooled archetype borrows the host's factor, but its own teams
never enter the host's anchor, so retuning it cannot move the host's scale. `anchorFromPooled` on
the host is still emitted and is always `0`; a non-zero value means the rule has regressed.

The artifact says so itself. A pooled row carries `pooledInto` and `selfAnchor` (its own top-K mean,
diagnostic only), while `anchor` holds the anchor it is actually calibrated against, so
`factor === target / anchor` stays true on every row:

```json
"armorer": { "anchor": 521.3, "factor": 0.767298, "pooledInto": "attack", "selfAnchor": 402.9,
             "distinctCarries": 1 }
```

**The map is a human decision, never a threshold.** `distinctCarries` is emitted alongside it and
the generator warns in both directions — a self-anchoring archetype under three carries, a pooled
one at three or more — but the warning nags; it does not act. Pooling and unpooling are rulings.

### What this costs

A pooled archetype is **not self-absorbing**, in both directions. This is the one real price, and
it is a standing maintenance obligation rather than a one-off:

* A retune of the pooled archetype's own output moves its calibrated scores, and therefore its
  strength labels. It is not absorbed: under one-way pooling the anchor never moves with it.
* A retune of the **host's** ceiling rescales the pooled archetype with no change to it at all.

Companion rule to "a linear retune is absorbed; a non-linear one is not":
**a pooled archetype is not self-absorbing.** See [reading scores](reading-scores.md).

Everything else survives intact. Pooling is still a single positive constant per archetype, so it is
still not per-boss and it still cannot reorder within an archetype — `calibration-check.mjs`
certifies exactly as before.

### Two independent staleness axes

The pooling map lives in a CLI script, which `FINGERPRINT_INPUTS` deliberately excludes so an
unrelated edit cannot manufacture a false stale reading. That exclusion means the fingerprint
**cannot see a pooling change at all**. So `--check` compares two things:

| Axis | Detects |
|----|----|
| `isStale()` | the engine/data fingerprint moved |
| `poolsDiffer()` | the committed `pools` map is not the one now in force |

Without the second, editing the map and forgetting to regenerate would pass `--check` silently —
the exact failure the fingerprint exists to prevent.

## Who must not import it

Consumers that only ever compare within one archetype — `rankings.js`, `compositions.js` — must
**not** use calibrated scores. Raw is correct there, and raw is what resolves the fine ordering
between variations of the same carry.

## Staleness is invisible unless you check for it

The anchors are fitted to the corpus that the engine and the data produce. So a change to
`team-scorer.js`, `units.json` or `bosses.json` silently invalidates them.

The staleness check is a SHA-256 fingerprint over exactly those three files:

| Included in the fingerprint | Deliberately excluded |
|----|----|
| `app/public/lib/common/team-scorer.js` | `bosses.json`'s display-only fields |
| `app/public/data/units.json` | Every CLI script |
| `app/public/data/bosses.json` | |

The exclusions exist so an unrelated edit does not manufacture a false stale reading.

**No test suite will catch a stale `calibration.json`.** They all assert against raw scores.
A stale file shows up only as a wrong-looking cross-archetype ladder. See
[the verification loop](../tooling/verification-loop.md).

## Two files

| File | Corpus |
|----|----|
| `calibration.json` | Released units |
| `calibration.preview.json` | Includes unreleased units — generated with `-p`. The CLIs read it under `--preview`, and the web pages fetch it under `?preview=true` ([preview mode](../ux/pages.md#preview-mode)) |

Both are generated. Regenerate them; never hand-edit.

### Merge and rebase conflicts

`.gitattributes` routes both files to a `keep-current` merge driver, so a rebase or merge keeps
one side silently instead of stopping on them. Regenerate once when it finishes. The driver is
registered per clone, so run this once after cloning:

```bash
git config merge.keep-current.driver true
```

Without it, git ignores the attribute and falls back to a normal conflict. Commits replayed in
the middle of a rebase carry a stale file until you regenerate at the end.

The transform itself lives in two copies, `lib/calibration.js` for Node and
`app/public/lib/common/calibration.js` for the browser.

## Code notes

### [CAL-01] The synthetic neutral boss is not in the fitting corpus

`matchups.js`, `calibration-check.mjs` and the team-builder page each append a weakness-less
synthetic boss as a mechanics-free reference ladder. The **fit** must not use it: it is a
diagnostic, not a matchup, and including it inflated every reported `n` by about 10% — the counts
that `LOW_CONFIDENCE_N` is checked against.

It changed no anchor when it was removed, and that is not an argument for having kept it. A
weakness-less boss scores too low to reach any top-K *today*; the moment an archetype had fewer
than K real-boss viable teams, synthetic teams would set a live anchor. Each consumer keeps its own
copy, so removing it from the generator affects nothing else.

### [CAL-02] Archetype pooling, and why the map is checked separately

See "Pooling" above for the rule and "Two independent staleness axes" for why `poolsDiffer()` is
not folded into `isStale()`.

Rejected alternatives: an anchor rule that stops any single carry setting a scale (trimmed
mean, a minimum of distinct carries in the top-K). That would also have lowered attack's anchor,
whose top-K is all Ye Shunguang, but YSG really is attack's ceiling. Auto-pooling below a
`distinctCarries` threshold was rejected too, because pooling is a ruling. Armorer's neutral p85
sitting about a third below the others in `--alignment` is by design, and the report says so.

### [CAL-03] `MIN_SELF_ANCHOR_CARRIES` is 3

Three is the smallest count at which a top-K mean can be set by more than one unit plus a tie.
Rupture sits at 5 and is the weakest self-anchoring archetype in the corpus, so 3 leaves real
headroom below the lowest thing currently considered acceptable.

Both warnings it drives are advisory. Nothing about the number changes a score; it changes whether
a human is told to look.

### [CAL-04] Pooling is one-way: the pooled archetype never sets the host's anchor

Armorer is pooled into attack (two armorers). Until 2026-11-22 its teams also entered attack's anchor
pool, and by then 6 of attack's top 10 were Sunbringer or Claret lines. Every armorer retune then moved
every attack score: re-sizing Maim [ARM-07] cost attack about 3% calibrated, and an ember-scar probe on
Sunbringer would have cost attack about 3% more and taken Claret back out of Excellent on The Defiler.

Owner ruling: armorer keeps attack's factor ("attackers mock armorer data"), but armorer teams no longer
count toward attack's anchor. Attack's anchor fell 534.5 -> 518 (factor 0.748 -> 0.772); anomaly and
rupture unchanged; certification passes. **Distortion check:** armorer's own top-10 mean (527.4 raw)
calibrates to about 407 with attack's factor, about 1.8% above the 400 a self-anchored archetype's top
teams land on; under two-way pooling it sat about 1.3% below. Same size, opposite sign, within the
"top teams land slightly above target" behaviour calibration already allows.

### [CAL-05] Per-archetype targets: an archetype's ceiling can sit above the others

Resolves SCORE-165 (2026-11-25). With one target, every archetype's best teams landed near 400 by
construction, so the engine could not say "the best anomaly teams out-damage the best attack teams".
Phoenix's Pompey line, about 28% above Evelyn's in raw score, landed under it after calibration.

**`ARCHETYPE_TARGETS`** in `generate-calibration.mjs` gives an archetype its own target. Unlisted
archetypes take `TARGET` (400); a pooled archetype takes its host's unless it sets its own, which is
then applied to the host's anchor. It is a **ruling**, like `ARCHETYPE_POOLS`: a statement about each
archetype's power level ("Why targets differ" above), revisited when the meta moves, never fitted
automatically. The values below were *sized* against pinned orderings; the *reason* they differ is
the power-level argument, not the orderings. `--check` reports a changed map as stale (`targetsDiffer`), for the same reason as
the pools map [CAL-02].

**Anomaly: 420** (415 before the element re-fit [SHILL-03]). The value is bounded by two orderings:

* **Lower bound, about 417:** Phoenix must clear Evelyn on Pompey (rankings TEST 116).
* **Upper bound, about 415:** Starlight Billy over Aria on Priest, at equal tier.

The window is empty, so the owner accepted Aria about 4 ahead of Starlight Billy, in the same band
(2026-11-25), and the target went to 420. Nangong/Miyabi/Yuzuha stays Great on Revenant.

**Armorer: 405, on attack's anchor.** A pooled archetype may now set its own target, applied to its
host's anchor, so pooling stays one-way [CAL-04]. Owner, 2026-11-25: Claret sat about 1% under
Excellent on UCC and The Defiler (rankings TEST 115) after the element re-fit, "a rounding error on
calibration".
**Rupture: 385** (owner, 2026-11-26, SCORE-172). Yixuan sets rupture's anchor, so cutting her raw credit
comes straight back through the factor; the target is the lever. Costs Starlight Billy his Excellent on Priest
(346, Great), which the owner accepted. Kusarikku (Seed/Cissia over Yixuan) and Thrall (Severian over Yidhari)
come out right; Marionettes narrows to Sigrid 362 vs Yixuan 367.

**Rupture: 394** (2026-11-29, SCORE-173), with the no-fuss credit at 50 [COMP-05]. The value sits in a narrow
window. The factor must stay at or above 0.663 to keep Yixuan Excellent on Butcher, and under 0.666 to keep
Banyue under Phoenix on Pompey (rankings TEST 116). 394 gives 0.665.

It is still one positive constant per archetype, so it cannot reorder anything within an archetype;
certification is unaffected.

**Not done with it:**

* **The Blasphemer's `shillIntensity: 5` stays.** Without it Phoenix and Sunbringer tie there.
* **SCORE-167 (Claret on Nightmare) is not a calibration problem.** Claret shares her factor with
  Sunbringer, who is already over-credited (SCORE-169), so no factor can lift one without the other.
  See the issue.

**Bands were not re-derived, deliberately.** After the element re-fit, the top bands grew against
phase 1 of the shill round: Excellent 344 → 379, Great 649 → 762, Good 1,185 → 1,413 (released corpus,
real bosses). The growth is entirely in shilled matchups:

| Carry's archetype rating on that boss | Good+ pairs |
|----|----|
| +2 | 768 → 1,255 |
| 0 | 1,136 → 983 |
| −1 | 66 → 54 |

That is the intended lift. Count-preserving cutoffs (355.8 / 323.1 / 296.9) would take it back and
push neutral matchups further down.

### [CAL-06] Excellent starts at 353.0, not the derived 353.3

Owner, 2026-11-29 (SCORE-173). Trigger/Claret/Robin on Sweeper scored 353.04, the last case under the
invariant that an on-element T0/T0.5 carry on a 0-or-better boss is Excellent. No other team in the corpus
scored between 353.0 and 353.3, so the move changes exactly one rating and no score. The other cutoffs are
unchanged.
