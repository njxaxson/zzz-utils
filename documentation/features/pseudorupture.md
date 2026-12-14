# FEATURE: Pseudorupture

**Status:** accepted and designed. The owner's game-intent calls and data values are settled.
Nothing is built.

## The problem

Wandering Hunter rates attack, anomaly and armorer −2, so L1 disqualifies every non-rupture carry
[SHILL-01]. Hunter's barrier against attack and armorer is defense
([boss design levers](../concepts/boss-design-levers.md)): rupture ignores defense, and everything
else hits a wall about 60% above most bosses. But enough defense shred and PEN pierce that wall
too, and some non-rupture teams pierce it:

* **Sunbringer** (fire, on-weakness, T0) needs no effort, and is very strong. Adding Trigger or
  Nicole to a Sunbringer/Robin base gives −45% or −60%. Trigger/Sunbringer/Nicole gives −85%. Rina
  already fits Sunbringer/Robin naturally, which opens Trigger/Rina/Sunbringer as well.
* **Sigrid** (ice, on-weakness, T0) with Trigger and Nicole or Rina beats Komano on Hunter.
* **Pyrois, Evelyn, Soldier 11, Ellen** with Trigger/Nicole are fallbacks for a player with no
  better attacker. They are sweaty runs, OK at best:
  * Evelyn at least hits the weakness.
  * Soldier 11 and Ellen need mindscapes above modelled investment.
* **Yanagi** reaches about 67% PEN with Rina, but Hunter is anti-anomaly on top of his defense.
* **Ye Shunguang** is stopped by Hunter's physical resistance.

A flat −2 is right for anomaly and for most attack and armorer teams. It is wrong for the
Sunbringer and Sigrid lines.

**Hunter is not the only case to design for.** A plausible future rupture-shill boss could have
high defense, wind and ice weakness, physical and ether resistance, and no anomaly barrier. There,
PEN-ratio Yanagi, or M1 Miyabi with Rina, would be a realistic answer. The ether resistance would
still weaken Miyabi by boxing out Nangong and Vivian. Such a boss would rate anomaly like attack
(barred by defense), not −2.

## Game facts

Owner-stated values, at modelled investment unless noted.

| Source | Kind | Value |
|----|----|----|
| Nicole | shred, enemy-wide | −40% |
| Trigger | shred, enemy-wide | −25% |
| Rina | PEN ratio, squad | +30% |
| Rina (M0W0, A-rank weapon, P6) | own PEN ratio: discs 32%, weapon 20%, base 5%, P6 7% | 64% |
| Sunbringer | own attacks ignore DEF | 20% |
| Ye Shunguang (W1) | shred on her own physical attacks | −20% |
| Yanagi | own PEN ratio: native 5% (M0), PEN-ratio disc 5 24%, 2-piece Puffer Electro 8% | 37% |
| Claret | own PEN ratio, from her default PEN-ratio disc 5 | ~25% |
| Every other unit, Sigrid included | own PEN ratio | 0% |
| Grace's signature (equipped by someone else) | PEN ratio | +24% (off-signature, not modelled) |
| Yanagi M1, Miyabi M1 | own PEN or shred | +10%, −15% (above M0, not modelled) |

**Stacking.** Shreds add, PEN ratios add, and the two pools multiply:
`bypass = 1 − (1 − Σshred) × (1 − ΣPEN)`. Trigger with Rina is `1 − 0.75 × 0.70 ≈ 48%`, the
owner's figure. Trigger, Sunbringer and Nicole together are 85%.

**Bypass climbs to neutral, never past it (owner).** A bypass team spends its buff and debuff
slots counteracting the boss, not boosting its own damage. Against a normal boss the same team
would start at neutral and turn that shred into extra damage, or would bring ATK or crit damage
instead. On a defense-barred archetype, the team starts negative and its shred and PEN lift it to
neutral at most.

## Requirements

1. **Emergent, not declared.** Whether a team qualifies is read from how much defense it bypasses,
   computed from shred and PEN data. A new shredder or PEN supporter works without edits elsewhere.
   No rule names a unit.
2. **Boss-generic, and archetype-generic.** The boss's own rating says which archetypes defense
   holds back. Any non-rupture carry archetype can be rated that way, anomaly included, so a future
   defense boss picks up Severian, Sigrid, Hugo, or PEN Yanagi with no unit-data change.
3. **The carry keeps its archetype.** A pseudorupture carry is still an attacker, armorer or
   anomaly agent:
   * no `rupture` tag or pseudo-role;
   * no Sheer, HP or Lucia credit;
   * no rupture no-fuss credit [COMP-05];
   * Lucia's and Pan's `avoid` lists still apply.

   Only the boss's verdict on the carry's archetype changes.
4. **−2 stays absolute.** A −2 rating is a ban that no bypass lifts. Hunter keeps `anomaly: -2`.
5. **Neutral is the ceiling.** Full bypass prices a barred archetype at 0, and the shred and PEN
   spent getting there earn nothing more.
6. **Each unit is geared for the fight, once.** Units are assumed to bring suitable endgame
   equipment, and S-rank DPS and stunners their signature weapons. A unit whose default loadout
   runs a PEN-ratio disc 5 carries it in `stats.pen`. There are no per-boss builds, no
   off-signature weapons, and no investment above M0W1 for S-rank DPS.
7. **Tier does the sorting.** The feature lifts a barrier, then the normal score decides. No team
   gets a bonus just for qualifying.
8. **Pseudorupture is a stopgap, never coverage (owner).** A player with a suitable rupture agent
   would use it. Owning a pseudorupture line never closes a rupture gap or suppresses a rupture
   pull recommendation: Sunbringer does not stop Hugie being recommended for rupture content.
   Pseudorupture lives only in matchup scoring.

## Approach

### Boss data: a "barred by defense" rating, −1.5

Add one rating value, for carry archetypes only:

| Rating | Meaning |
|----|----|
| −2 | Banned. Disqualified (lenient: penalised). Bypass never lifts it |
| **−1.5** | **Barred by defense.** Disqualified below the bypass floor. Above it, ramps from −1's factor to 0 |
| −1 | A strong factor penalty, as today. Bypass does not touch it |

Hunter becomes `attack: -1.5, armorer: -1.5, anomaly: -2, rupture: 2`. A future defense boss with
no anomaly barrier rates anomaly −1.5.

**Why a half step.** −1.5 sits between the two values it moves between. Below the floor it
behaves as −2, and at the floor it is priced as −1.

**The plain −1 is not relieved.** Wherever it is used today it has non-defense causes: Revenant's
crit-damage mechanic, and Horizon's abloom and CD debuff.

Everything that reads ratings, checked against the code:

* **Loader (`getBossShillRatings`).** It accepts integers only. Allow −1.5 for carry-archetype keys
  only, and keep rejecting it for role keys.
* **L1 (`checkDisqualifications`).** Today it reads exactly −2 through `getShillKeysRated`. It
  adds the −1.5 check described below.
* **`computeShillFactor`.** Its `ARCHETYPE_SHILL_FACTOR[r]` lookup is a table index, so −1.5 must
  not reach it. It branches to the relief factor first.
* **Pseudo-role penalty.** It costs 15 per point below 0 and is arithmetic, so a pseudo-attacker
  on Hunter would pay 22.5. Acceptable; no change.
* **UI.** `formatShillRatings` shows "attack −1.5". The agent-detail `shillMatch` and the
  Deadly Assault "favors" list only compare against +2.
* **Unaffected readers:** the off-element waiver (+2), the anti-rupture discount (rupture ≤ −1),
  and COMP-05 (rupture ≥ 2).

### Unit data: innate shred and PEN are stats

A unit's own shred and PEN go in [`mechanics.stats`](../data-model/stats.md).

**`stats.pen` already exists but means nothing yet.** It is in `STAT_KEYS`, and
`STAT_BASELINE_BY_CLASS` gives attack, anomaly and armorer `pen: 1`. No scorer path reads it, and
the pull engine uses it only as a "not a teammate need" key.

* Give it a meaning: PEN ratio, at 10% per point, read arithmetically. Half steps are allowed, but
  never as a table index.
* Set every class baseline to `pen: 0`.
* Nothing reads it today, so this should be behaviour-neutral. Confirm with a calibration
  regeneration in which only `engineFingerprint` and `generated` change.
* Rina's `buffs.pen: 3` stays the squad buff. Her own `stats.pen` is the stat line that buff is
  computed from, the way a support's ATK drives an ATK buff. It is read only for a DPS, so it moves
  no score.

**`stats.shred` is new**, a unit's own defense shred or defense ignore, at 10% per point. It needs
a `STAT_KEYS` entry and a `shred: 0` baseline in every `STAT_BASELINE_BY_CLASS` row, because the
load-time assertion requires both.

**Scope.** Both stats apply to the unit's own damage only. Teammate `debuffs.defense` applies
enemy-wide, and teammate `buffs.pen` applies squad-wide.

| Unit | Entry |
|----|----|
| Sunbringer | `shred: 2` |
| Ye Shunguang | `shred: 2` |
| Yanagi | `pen: 3.5` |
| Claret | `pen: 2.5` |
| Rina | `pen: 6.5` (64%; off the 0–3 scale, like Remielle's `atk: 4`) |

**One rate for every source.** The model also reads teammates' `debuffs.defense` and `buffs.pen`
at the same 10% per point, so that stats and buffs combine on one scale.

* This reads Trigger's `defense: 2` as 20%, against an in-game 25%. Accept the undercount and fit
  the thresholds against the engine's own figures.
* Re-declaring Trigger as `2.5` would also move her L4 pricing everywhere, so it is not part of
  this feature.

### Engine

**Resolve `defenseBypass` per DPS onto the `UnitContext`**, like every other per-team value
([unit context](../engine/unit-context.md)):

* shred: the unit's own `stats.shred`, plus every teammate's `debuffs.defense`;
* PEN: the unit's own `stats.pen`, plus every teammate's `buffs.pen`;
* each pool is summed and capped at 1, then combined by the stacking formula.

**Relief.** A unit whose carry archetype the boss rates −1.5 is priced by a ramp on its bypass:

| Bypass | Effect |
|----|----|
| below `PSEUDORUPTURE_FLOOR` | Disqualified (lenient: penalised as −2 is) |
| at the floor | Priced as −1 (−14%) |
| floor to `PSEUDORUPTURE_FULL` | Factor ramps linearly from −14% to 0 |
| at or above full | Priced at 0 |

**`PSEUDORUPTURE_FULL` is 65% (owner).** That is about Trigger plus Nicole alone. A carry reaches
full relief only when its own shred or PEN takes it past that stack: Sunbringer, Claret, or
Yanagi with Rina. Evelyn, Ellen and Pyrois on Trigger plus Nicole stay on the ramp. The engine
reads that stack as 60%, because of the Trigger undercount, so the line is not a coin-flip.

**`PSEUDORUPTURE_FLOOR` is 44% (owner).** That is exactly Trigger/Sigrid/Rina, a line that is
"good enough to try". The ceiling is fixed at 0 (requirement 5). No threshold is left to tune.

**Compare in whole percents.** Both thresholds sit exactly on stacks the engine computes:
Trigger/Sigrid/Rina is the floor, and Yanagi/Rina is full. So round `defenseBypass` to a whole
percent before comparing, and floating-point noise cannot drop a team from one side to the other.

**Shred and PEN are spent, not paid twice.** For a DPS on a −1.5 archetype:

* L4 prices teammates' `debuffs.defense` and `buffs.pen` at 0;
* the defense-debuff diametric pair is suppressed for that consumer, as the anti-rupture
  suppression already does;
* the relief ramp is the whole value of that shred and PEN, and bypass beyond full relief is
  wasted.

Everyone else on the team, and every other boss, prices them as today. This is the high-defense
mirror of the anti-rupture discount, which halves the same credits where defense is low.

**Consumers:**

* **L1, `checkDisqualifications`:** a DPS on a −1.5 archetype is disqualified unless its own
  `defenseBypass` reaches the floor. Each such DPS is checked on its own, so a team cannot carry an
  unrelieved second one.
* **`computeShillFactor`:** a primary carry on a −1.5 archetype takes the relief factor, before
  the table lookup.
* **L4 buff and diametric pricing:** the zeroing above.

**Deliberately untouched, so requirement 3 holds without special cases:**

* the off-element waiver [SHILL-03];
* rupture no-fuss credit [COMP-05];
* Lucia and Pan's synergy and `avoid` rules;
* the anomaly model's buildup and proc math.

**Trace and label.** The trace gets `pseudorupture: { bypass, factor }`. The result card shows
"Pseudorupture" with the bypass percentage, so a non-rupture team on a defense boss explains
itself. This is a UI change, verified in the browser, with no test.

**New tag:** `[SHILL-06]`, documented under the shill section of
[boss object](../data-model/boss-object.md). The rating table there and in
[boss design levers](../concepts/boss-design-levers.md) gains the −1.5 row.

### Target bands (owner)

Hunter has had no Deadly Assault rotation with Sunbringer, so above the hard pins these are soft.

**Hard pins (ranking tests):**

* The best Sunbringer team beats the best Komano/Lucia team.
* The best Sigrid team beats the best Komano/Lucia team.
* Pyrois, Evelyn, Soldier 11 and Ellen lines are OK at best, and below Koleda/Komano/Pan.
* No anomaly team scores on Hunter.

**Soft (check on the boss walk, do not pin):**

* Sigrid may reach Yixuan.
* Sunbringer may reach or pass Banyue, Yidhari and Hugie.

The owner's experience is that Hunter is effortless for Sunbringer, from the Hollow Zero version.
Leaning high for Sunbringer is acceptable. With the ceiling fixed at neutral, her height has to
come from her tier and her on-weakness element.

### Expected bypass (engine figures, 10% per point)

| Team | Bypass | Expected |
|----|----|----|
| Hunter: Trigger / Sunbringer / Nicole | 80% | Full relief |
| Hunter: Trigger / Claret / Nicole | 70% | Full relief |
| Hunter: Sunbringer / Robin / Nicole | 60% | On the ramp |
| Hunter: Trigger / Rina / Sunbringer | 58% | On the ramp |
| Hunter: Trigger / Sigrid / Nicole | 60% | On the ramp |
| Hunter: Trigger / Sigrid / Rina | 44% | Qualifies, exactly at the floor (priced as −1) |
| Hunter: Trigger / Pyrois / Nicole | 60% | On the ramp; OK at best |
| Hunter: Trigger / Ellen / Nicole | 60% | On the ramp; OK at best |
| Hunter: Sunbringer / Robin / any non-shredder | 20% | Still disqualified |
| Hunter: Yanagi / Rina / anyone | 65% | Still disqualified (anomaly −2) |
| Hunter: Ye Shunguang / anyone | — | Still disqualified (physical resistance) |
| Synthetic boss, anomaly −1.5: Yanagi / Rina | 65% | Full relief |
| Synthetic boss, anomaly −1.5: Miyabi / Rina (M0) | 30% | Still disqualified |

Sigrid's hard pin (above Komano/Lucia) has to hold from the ramp, through her T0 tier and her
on-weakness element, not from full relief.

The synthetic-boss rows are mechanics tests, not ranking tests, because no such boss ships.

### Downstream

* **Pull engine: pseudorupture never fills a rupture gap (requirement 8).**
  * It is boss-blind. It never calls `scoreTeamForBoss`, which only the matchup pages reach,
    through `team-pool.js`.
  * Archetype coverage buckets owned carries by tag and tier. Sunbringer stays an armorer and
    Sigrid an attacker, so a roster with them and no rupture carry still has a rupture gap, and
    rupture pulls like Hugie are still recommended.
  * Keep it that way. Neither the gap detectors nor `mechanicsFitScore` may read `defenseBypass`,
    `stats.shred`, `stats.pen` or Hunter scores as rupture coverage.
  * Add a recommendation test: a roster with Sunbringer, Trigger and Nicole and no rupture carry
    still gets the rupture gap, with Hugie among its candidates.
  * `stats.shred` joins `FOUNDATIONAL_STAT_KEYS` automatically through `STAT_KEYS`, so it is never
    read as a missing partner.
* **Calibration.** Hunter attack and armorer rows that were disqualified now score and enter those
  archetypes' anchors. Regenerate, then confirm `calibration-check.mjs` shows no inversions.
* **Deadly Assault allocation.** Sunbringer competes for the Hunter slot. Run `test-bucketing.mjs`.
* **Team recommendations page.** `buildCustomBoss` makes the archetype picker a pure filter: a
  deselected archetype is −2, and a selected one is absent (0). It must only ever write −2, 0 or
  +2, never −1, +1 or −1.5. That keeps a deselected archetype a hard filter that no bypass lifts,
  so pseudorupture never appears on a custom boss. Check this when the loader starts accepting
  −1.5.

## Rejected

Rejected: granting `rupture` as a `pseudoRole` when named shredders are present. The rule counts
names instead of bypass, so every new shredder means editing every carry. It encodes Hunter's
element: Sigrid qualifies and Ellen would need her own rule. A new rupture boss would need fresh
entries. And it would hand the carry rupture's Sheer, Lucia and no-fuss credit, which it does not
earn.

Rejected: raising the L4 shred and PEN weights on defense bosses. L4 runs after L1, so no weight
lifts a disqualification, and it would pay the shred twice (requirement 5).

Rejected: a boss-side list of archetypes bypass cannot lift. The rating already says it: −2 is a
ban, −1.5 is a defense barrier.

Rejected: relieving the plain −1. Its existing uses are not about defense.

Rejected: a per-boss disc-5 swap. Units carry one loadout, already suited to endgame, and any
PEN-ratio disc they normally run is in `stats.pen`.

## Build order

1. Give `stats.pen` its meaning and drop its class baselines to 0. Regenerate calibration and
   confirm it is neutral, as its own step.
2. Add the `stats.shred` key and its baselines, the unit entries, and the docs.
3. Make the loader accept −1.5 for carry archetypes. Add the `defenseBypass` resolver on
   `UnitContext`. Add mechanics tests for the stacking formula, the caps, and self-versus-teammate
   scope.
4. Add the L1 check, the shill-factor ramp and the L4 zeroing. Add mechanics tests for:
   * floor, ramp and ceiling, including the exact 44% and 65% stacks;
   * that −2 is never relieved;
   * that anomaly qualifies on a synthetic −1.5 boss;
   * that −1 bosses are untouched;
   * that there is no Lucia or COMP-05 credit;
   * that shred is not priced in L4 for a relieved carry.
5. Move Hunter's attack and armorer to −1.5. Take a `score-dump` first and predict that only Hunter
   rows move. Floor (44%) and full (65%) are fixed, so check the result against the target bands instead of fitting.
6. Add the hard-pin ranking tests, one team per line, and the rupture-gap recommendation test. Then regenerate calibration, run all six
   suites, and run `calibration-check`.
7. Add the result-card label, verified in the browser. Move this spec to `issues/resolved/` and
   its content into the boss-object, levers, stats and unit-data docs.
