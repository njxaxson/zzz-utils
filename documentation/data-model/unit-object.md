# The Unit Object

Everything the engine knows about a unit is read from `app/public/data/units.json`. This is a
contract a human edits by hand.

## Shape

```json
{
  "id": "aria", "name": "Aria", "aliases": ["..."],
  "image": "./assets/characters/aria.webp",
  "rank": "S", "limited": true, "released": "2.6", "tier": 0.5,
  "tags": ["anomaly", "ether", "aod", "assist:defensive"],
  "join": ["stun", "support"],
  "faction": "Angels of Delusion",
  "available": true,
  "synergy": { "units": [], "tags": [], "avoid": [] },
  "mechanics": { "damage": { "enhanced": 2, "abloom": 2 }, "scaling": { "veils": 2 } },
  "displayText": "Free text shown on the character summary",
  "gender" : "female",
  "species" : "robot"
}
```

## The top-level fields

| Field | Notes |
|----|----|
| `tier` | Numeric, **T0 is best**. Tiers change often — read the data, never quote a tier from documentation |
| `released` | Patch version when the unit was released (e.g., "1.0", "2.4", "3.1") |
| `tags` | Role, element, faction and assist type combined. `title` marks a titled unit |
| `join` | Additional Ability prerequisite — see [additional abilities](../concepts/additional-abilities-join.md) |
| `available: false` | Unreleased. Included for pre-release testing, surfaced by the CLI's `--preview` flag and the web pages' `?preview=true` ([preview mode](../ux/pages.md#preview-mode)) |
| `aliases` | Fuzzy CLI matching — "S11", "YSG" |
| `mechanics` | The interesting part. See [mechanics overview](mechanics-overview.md) |

## What investment a unit is modelled at

Every `mechanics` value describes the unit at one fixed investment level: P6 where a potential vision
exists, S-ranks at M0, A-ranks at M6W5. See [investment assumptions](../concepts/investment-assumptions.md).
Join conditions are assumed met, so a unit's Additional Ability counts as active.

## `synergy` — largely retired

Mechanics express nearly everything now. What survives:

### `synergy.units` — the named-partner bonus

Two forms:

**A bare name** (`"Velina"`) pays when that unit is on the team. When *both* sides of a pair
declare each other, it also earns a mutual bonus — so a reciprocal declaration is worth far
more than a one-way one.

**A** `"+"`-joined group (`"Remielle+Velina"`) is **conjunctive**: it pays only when every unit
named is present, and pays nothing at all on a partial match. This is for a carry whose real
partner is a *pair* rather than a unit. Alice wants Remielle **and** Velina together; neither
alone is what makes her work. It is worth more than a bare name because satisfying it costs
both remaining slots.

There are three conjunctive declarations today, and they are all the same team:

| Declaration | |
|----|----|
| Nangong's `"Aria+Sunna"` | |
| Aria's `"Nangong+Sunna"` | the Angels of Delusion — see `[AOD-01]` below |
| Sunna's `"Nangong+Aria"` | |

Every earlier conjunctive declaration has been deleted. Alice's `"Remielle+Velina"` went when
phase 3 of the anomaly overhaul stripped the declared anomaly relationships to find out how much
the mechanics could carry; they carried it. The Trigger / SAnby / Seed pair went when the real
cause was fixed — Cissia now resolves her support pseudo-role from a second electric attacker
rather than from Seed's id, so the team stopped classifying supportless and stopped needing a
declaration to clear its floor.

That history is the standard to hold a new one to: **both predecessors turned out to be papering
over something modellable.** Read [the internals notes](../notes/adjudications.md) before adding
a fourth.

Both forms are deliberate exceptions to
[mechanics-emergent scoring](../engine/design-premise.md), in the same spirit as
[declared archetypes](declared-archetypes.md). They exist for relationships whose real cause is
too granular to model — Aria's and Alice's edge beside Remielle and Velina was anomaly-buildup
cadence, and this engine does not simulate cadence.

### `[AOD-01]` Why the Angels of Delusion are declared, and how the bonus is sized (now 35)

`Nangong/Aria/Sunna` is the one team in the game carried by declaration rather than by modelled
mechanics. Owner's reasoning: much of its real strength is innate faction synergy that is very
hard to model: for example, AoD members join each other in team attacks and increase each other's modifiers, 
and the game is also suspected of carrying additional hidden modifiers that fire only when all
three are together. **A conjunctive group is the literal encoding of that sentence**, which is why
this is a good use of the mechanism rather than a stopgap like the two before it.

**Conjunctive and not mutual, and the distinction is not cosmetic.** A mutual Nangong ↔ Aria pair
reaching the same total would also pay on every *other* team holding those two — `Nangong/Aria/
Yuzuha` and friends — lifting teams nobody asked to lift. The conjunctive form is airtight, and
that was measured rather than assumed: adding these three declarations moved **exactly 14
team-boss rows, every one of them this single team**, with no two-of-three team touched at all.

**`CONJUNCTIVE_SYNERGY_BONUS` was re-derived 55 → 45** as part of this. The 55 had been sized for
the Trigger / SAnby / Seed stopgap, which no longer exists, so by the time this landed the
constant had **no users at all** — its basis was gone, not merely stale. Three declarations at 45
gives 135 raw, which is what the target asked for:

| bonus | L5 raw | AoD vs the better reference, averaged | top non-Miyabi/non-Remielle anomaly team |
|----|----|----|----|
| 35 | 105 | −46.7 | 11 of 14 bosses |
| 40 | 120 | −32.3 | 11 of 14 |
| **45** | **135** | **−17.5** | **12 of 14, never worse than 3rd** |
| 50 | 150 | −2.7 | 14 of 14 |
| 55 | 165 | +12.4 | 14 of 14 |

The references are `Nangong/Miyabi/Yuzuha` and `Aria/Remielle/Velina`, and the average is taken
over the 14 bosses where AoD and at least one reference are both viable. The owner's target was
15–20 points back; 45 is the only half-step value inside it.

**Sized against a ladder, not derived from a mechanic** — say so whenever it moves. The table
above is the original 3.3 fit. Rankings TEST 94 guards the sizing from both sides, re-specified by
the owner on 2026-11-18 after 3.4 turned the old test red without AoD moving (its two fixed
references were 3.3's premier teams). It now compares AoD on every real boss with three references
defined by who is on the team: the best team with Remielle, the best with Miyabi but not Remielle,
and the best with Alice but neither. Gaps are in rank bands. (Until 2026-11-25 they were asserted on
the median; see the re-specification at the end of this note.)

**Re-sized 45 -> 40 (owner, 2026-11-22),** after the element rework [ELEM-01] left Full AoD on top
of the Butcher, 6 above Miyabi. 40 puts it about 4 under Miyabi there, lets Kafka/Remielle/Vivian pass
it on Stagnant Aberrant, keeps it within a band of Yixuan on the Fiend, and leaves it 30 clear on
Discordant Solo. The 15 raw lands only on this one team (16 rows moved, all down).

| Reference | Measured median (bonus 40) | Allowed |
|----|----|----|
| best Remielle team | −5.4 bands | at most −4 (comfortably under) |
| best Miyabi team (no Remielle) | 0.0 bands | −2 to +2 |
| best Alice team (no Remielle, no Miyabi) | +11.4 bands | at least +4 (comfortably over) |

The Miyabi bound is the one that catches an undersized declaration; the other two each bound one side.
Too high means the declaration is oversized, too low undersized. The median, not the mean, because matchup swings single bosses by 15
bands either way; the synthetic neutral boss is excluded because it is not a fight. Mechanics TEST 32 pins the *gating* and deliberately knows nothing
about the amount; it used to assert `>= 55` and broke on this re-derivation, which was a hidden
pin rather than a real failure.


**TEST 94 re-specified, bonus unchanged at 40 (owner, 2026-11-25).** After the element re-fit [SHILL-03]
the median-based test went red, but no bonus value could pass it: the Remielle and Miyabi lines had
moved to under a band apart, so "4+ under Remielle" and "within 2 of Miyabi" could not both hold. The
old pass had rested on the median boss being Horizon, one of the bosses where Aria is off-element.
The owner replaced the median with three per-boss assertions:

* **Alice:** on every boss where both are viable, AoD is at least 3 bands better.
* **Miyabi:** on equal footing (both viable, and the boss is weak to both ice and ether or to
  neither), within 1.5 bands.
* **Remielle:** its lead over AoD averages at least 3 bands, and it leads on more than 75% of bosses.

At 40: every Alice gap is 6+ bands, the equal-footing Miyabi gaps are within 0.5, and Remielle leads
by 3.7 on average and on 12 of 15 bosses. AoD over Remielle on Solo and Horizon is a bug (SCORE-168);
Sweeper may be legitimate. Verified non-vacuous: at a bonus of 80 the Miyabi part fails on every equal-footing boss.

**Re-sized 40 -> 35 (2026-11-29, SCORE-168),** together with the favored repeat share [SHILL-05]. At 40 Full AoD
led the teams its bosses were built for:

| Board | Before | After |
|----|----|----|
| Scorched Horizon | AoD 438 over Promeia/Remielle/Vivian 433 | Promeia/Remielle/Vivian 436 over AoD 431 |
| Sanguine Sweeper | AoD 422 over Kafka/Vivian/Yuzuha 412 | Kafka/Vivian/Yuzuha 415 over AoD 413 |
| Discordant Solo | AoD 470 over Aria/Remielle/Velina 438 | Aria/Remielle/Velina 441 over AoD 440 |

**35 is the floor.** At 32, AoD falls more than 1.5 bands under Miyabi on Butcher and Marionettes, both
equal-footing bosses (rankings TEST 94 b). On Solo the favored schedule [SHILL-05] does the rest; what remains is Solo's veil weakness, which
the boss is built around (Sunna), and Nangong as an on-element stunner.

### The other two

* `synergy.tags` is unused. Ju Fufu's `["rupture"]` stopgap was removed when her chain and ultimate buffs were modelled (`[BUFF-13]`).
* `synergy.avoid` is a near-disqualification for anti-synergy too awkward to model
  mechanically — a hard disqualification in strict mode, a large penalty in
  [lenient mode](../engine/element-resistance.md). Currently unused by any unit.


### Additional unit metadata fields

* `displayText` is rendered on the Character Summary page.
* `gender` indicates the unit’s gender (male, female, nonbinary, etc.). Not currently used by the code anywhere. 
* `species` indicates the unit’s species, subspecies, or additional species classifiers. Not currently used by the code anywhere. 


