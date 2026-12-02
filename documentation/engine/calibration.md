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
higher should land higher. Each archetype's factor is fitted so its best teams land near its
**target**: 400 by default, higher where the archetype's power level really is higher [CAL-05].

It sits outside the scorer on purpose: inside it, fitting anchors would be a fixed-point problem,
and the suites' absolute thresholds would stop meaning anything.

## Why targets differ: power creep by recency

Owner ruling: archetypes don't age evenly. An archetype's power level is the level of the units
that make it up, and newer units are stronger.

* **Anomaly (420).** Season 3 brought powerful new anomaly mechanics (Velina's vortexes,
  Remielle's lumen and Luminize, Phoenix's anomaly crit) that give anomaly teams a much higher
  ceiling than any other archetype.
* **Armorer (405, on attack's anchor).** Sunbringer and Claret are deliberately overtuned relative
  to attack. Claret plays in the same T0/T0.5 band as Severian and Sigrid, while attack's pool also
  carries a long tail of older and lower-tier units (Anton, Corin, Season 2 attackers like Seed)
  that dilute it. So avg(armorers) > avg(attackers), and armorer sits slightly higher on attack's
  scale.
* **Rupture (394).** Rupture's ceiling is a Season 2 agent, so it sits below the default. The
  value goes with the rupture no-fuss credit [COMP-05].
* **Attack (400)** takes the default.

The values are sized against owner-pinned orderings (see the code note). **When the meta moves**
(a new season, new units in an archetype, older units falling off), revisit the targets. They are
a statement about power levels, not a fit, and nothing re-derives them automatically.

## How the anchor is chosen

An archetype's anchor is the mean of its global top-K teams, **excluding any team that contains
one of that boss's `favored` units**. A shill-forced score like Miyabi on Sacrifice Bringer is
not earned strength. Three other anchoring schemes looked obviously right and failed; see
[known pitfalls](../notes/known-pitfalls.md).

**The objective is p85 on the synthetic neutral boss**: deep enough to be plausible
single-archetype builds, not the ceiling again, and with no shill to confound it.

**The certification is trivially true, which is what makes it a good trap.** A positive
constant can't reorder a group. So any within-archetype inversion means a clamp, a per-boss term
leaking into a factor, rounding applied to the result rather than the factor, or a mislabelled
archetype.

**A per-agent ladder only moves where it mixes archetypes.** That's why `rankings.js` stays raw.

## What it deliberately is not

**Not per-boss.** A per-boss factor would erase the boss-matchup signal the engine exists to
produce; with a global factor an anomaly team still climbs on an anomaly-shill boss.

**Not non-linear.** A flat per-archetype scalar **cannot reorder within an archetype**, which
`calibration-check.mjs` certifies with zero tolerance.

## Pooling: an archetype that does not anchor itself

An anchor is a top-K mean, so it measures an archetype's **ceiling**, set by its best carry. With
**one** carry the ceiling *is* that carry: it is pinned to the target by construction, however
good the competition is, and no amount of sample size fixes that.

`ARCHETYPE_POOLS` in `generate-calibration.mjs` names archetypes that give up their own anchor and
fold into a host's instead:

```javascript
const ARCHETYPE_POOLS = { armorer: 'attack' };
```

Pooling is **one-way** [CAL-04]: a pooled archetype borrows the host's anchor, but its own teams
never enter it, so retuning it cannot move the host's scale. `anchorFromPooled` on the host is
always `0`; a non-zero value means the rule has regressed.

A pooled row carries `pooledInto` and `selfAnchor` (its own top-K mean, diagnostic only), while
`anchor` holds the anchor it is actually calibrated against, so `factor === target / anchor` on
every row:

```json
"armorer": { "anchor": 521.3, "factor": 0.767298, "pooledInto": "attack", "selfAnchor": 402.9,
             "distinctCarries": 1 }
```

**The map is a human decision, never a threshold.** The generator warns in both directions (a
self-anchoring archetype under three carries, a pooled one at three or more) but does not act.
Pooling and unpooling are rulings.

### What this costs

A pooled archetype is **not self-absorbing**, in both directions: a retune of its own output moves
its calibrated scores and strength labels (the anchor does not follow), and a retune of the
**host's** ceiling rescales it with no change to it at all. This is the companion rule to "a
linear retune is absorbed; a non-linear one is not" ([reading scores](reading-scores.md)).

### Two independent staleness axes

The pooling map lives in a CLI script, which `FINGERPRINT_INPUTS` deliberately excludes, so the
fingerprint **cannot see a pooling change at all**. `--check` compares two things:

| Axis | Detects |
|----|----|
| `isStale()` | the engine/data fingerprint moved |
| `poolsDiffer()` | the committed `pools` map is not the one now in force |

Without the second, editing the map and forgetting to regenerate would pass `--check` silently.

## Who must not import it

Consumers that only ever compare within one archetype — `rankings.js`, `compositions.js` — must
**not** use calibrated scores. Raw is correct there, and raw resolves the fine ordering between
variations of the same carry.

## Staleness is invisible unless you check for it

The anchors are fitted to the corpus, so a change to `team-scorer.js`, `units.json` or
`bosses.json` silently invalidates them. The staleness check is a SHA-256 fingerprint over exactly
those three files. Every CLI script and `bosses.json`'s display-only fields are excluded, so an
unrelated edit does not manufacture a false stale reading.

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
one side silently; regenerate once when it finishes. The driver is registered per clone (without
it, git falls back to a normal conflict), so run this once after cloning:

```bash
git config merge.keep-current.driver true
```

The transform itself lives in two copies, `lib/calibration.js` for Node and
`app/public/lib/common/calibration.js` for the browser.

## Code notes

### [CAL-01] The synthetic neutral boss is not in the fitting corpus

`matchups.js`, `calibration-check.mjs` and the team-builder page each append a weakness-less
synthetic boss as a mechanics-free reference ladder. The **fit** must not use it: it is a
diagnostic, not a matchup, and it would inflate every reported `n` (the counts `LOW_CONFIDENCE_N`
is checked against). If an archetype ever had fewer than K real-boss viable teams, synthetic teams
would set a live anchor. Each consumer keeps its own copy.

### [CAL-02] Archetype pooling, and why the map is checked separately

See "Pooling" above for the rule and "Two independent staleness axes" for why `poolsDiffer()` is
not folded into `isStale()`.

Rejected: an anchor rule that stops any single carry setting a scale (trimmed mean, a minimum of
distinct carries in the top-K), because it would also lower attack's anchor, whose top-K is all
Ye Shunguang, and YSG really is attack's ceiling. Rejected: auto-pooling below a `distinctCarries`
threshold, because pooling is a ruling. Armorer's neutral p85 sitting about a third below the
others in `--alignment` is by design, and the report says so.

### [CAL-03] `MIN_SELF_ANCHOR_CARRIES` is 3

Three is the smallest count at which a top-K mean can be set by more than one unit plus a tie.
Rupture sits at 5 and is the weakest self-anchoring archetype in the corpus, so 3 leaves real
headroom. Both warnings it drives are advisory: the number changes whether a human is told to
look, never a score.

### [CAL-04] Pooling is one-way: the pooled archetype never sets the host's anchor

With two-way pooling, armorer lines filled most of attack's top 10, so every armorer retune (for
example re-sizing Maim [ARM-07]) moved every attack score by a few percent.

Owner ruling: armorer keeps attack's factor ("attackers mock armorer data"), but armorer teams do
not count toward attack's anchor. **Distortion check:** armorer's own top-10 mean calibrates to
about 2% above the target a self-anchored archetype's top teams land on, within the "top teams
land slightly above target" behaviour calibration already allows.

### [CAL-05] Per-archetype targets: an archetype's ceiling can sit above the others

With one target, every archetype's best teams land near 400 by construction, so the engine could
not say "the best anomaly teams out-damage the best attack teams" (Phoenix's Pompey line is about
28% above Evelyn's raw).

**`ARCHETYPE_TARGETS`** in `generate-calibration.mjs` gives an archetype its own target. Unlisted
archetypes take `TARGET` (400); a pooled archetype takes its host's unless it sets its own, which
is then applied to the host's anchor, so pooling stays one-way [CAL-04]. It is a **ruling**, like
`ARCHETYPE_POOLS` ("Why targets differ" above): the values were *sized* against pinned orderings,
but the *reason* they differ is power level. `--check` reports a changed map as stale
(`targetsDiffer`), as for the pools map [CAL-02].

* **Anomaly: 420.** Phoenix must clear Evelyn on Pompey (rankings TEST 116), which needs about
  417; Starlight Billy over Aria on Priest would need at most about 415. The window is empty; owner
  ruling: Aria about 4 ahead of Starlight Billy, in the same band, is acceptable.
* **Armorer: 405, on attack's anchor.** Lifts Claret to Excellent on UCC and The Defiler
  (rankings TEST 115); owner ruling: the shortfall below it is "a rounding error on calibration".
* **Rupture: 394**, with the no-fuss credit [COMP-05]. Yixuan sets rupture's anchor, so cutting
  her raw credit comes straight back through the factor; the target is the lever. The factor must
  stay at or above 0.663 to keep Yixuan Excellent on Butcher, and under 0.666 to keep Banyue under
  Phoenix on Pompey (rankings TEST 116). 394 gives 0.665.

**Not done with it:**

* **The Blasphemer's `shillIntensity: 5` stays.** Without it Phoenix and Sunbringer tie there.
* **Claret on Nightmare is not a calibration problem.** Claret shares her factor with Sunbringer,
  who is already over-credited, so no factor can lift one without the other.

**Bands are not re-derived, deliberately.** Per-archetype targets grow the top bands entirely in
shilled matchups (carry's archetype rated +2 on the boss), which is the intended lift.
Count-preserving cutoffs would take it back and push neutral matchups further down.

### [CAL-06] Excellent starts at 353.0, not the derived 353.3

Owner ruling. Trigger/Claret/Robin on Sweeper scores 353.04 and is the last case of the invariant
that an on-element T0/T0.5 carry on a 0-or-better boss is Excellent. No other team scores between
353.0 and 353.3, so the cutoff changes exactly one rating and no score.
