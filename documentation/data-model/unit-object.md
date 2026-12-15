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
| `acquisition` | Optional array of non-banner sources: `loss-pool`, `starter` (given to new players), `free` (holiday giveaway), `shop`, `story` (unlocked through the story: Pyrois), `initial` (owned from the start: Nicole, Anby, Billy). A unit may list several. Read by the pull engine ([who is a pull](../recommendations/who-is-a-pull.md)); `story` and `initial` also set roster defaults (not owned; locked owned) |
| `released` | Patch version when the unit was released (e.g., "1.0", "2.4", "3.1") |
| `tags` | Role, element, faction and assist type combined. `title` marks a titled unit |
| `join` | Additional Ability prerequisite — see [additional abilities](../concepts/additional-abilities-join.md) |
| `flex` | FLEX compatibility 0–3; unannotated is 0. UI only — see [roster FLEX](../ux/roster-flex.md) |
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

There are three conjunctive declarations today, all the same team: Nangong's `"Aria+Sunna"`,
Aria's `"Nangong+Sunna"` and Sunna's `"Nangong+Aria"` — the Angels of Delusion, see `[AOD-01]`.

**Hold a new one to a high standard.** Earlier conjunctive declarations (Alice's
`"Remielle+Velina"`, a Trigger / SAnby / Seed pair) each turned out to be papering over something
modellable, and were deleted once the mechanics carried it. Read
[the internals notes](../notes/adjudications.md) before adding a fourth.

Both forms are deliberate exceptions to
[mechanics-emergent scoring](../engine/design-premise.md), in the same spirit as
[declared archetypes](declared-archetypes.md). They exist for relationships whose real cause is
too granular to model, such as anomaly-buildup cadence, which this engine does not simulate.

### `[AOD-01]` Why the Angels of Delusion are declared, and how the bonus is sized (now 35)

`Nangong/Aria/Sunna` is the one team in the game carried by declaration rather than by modelled
mechanics. Owner's reasoning: much of its real strength is innate faction synergy that is very
hard to model (AoD members join each other in team attacks and increase each other's modifiers),
and the game is suspected of carrying hidden modifiers that fire only when all three are together.
**A conjunctive group is the literal encoding of that sentence.**

**Conjunctive and not mutual, and the distinction is not cosmetic.** A mutual Nangong ↔ Aria pair
reaching the same total would also pay on every *other* team holding those two
(`Nangong/Aria/Yuzuha` and friends). The conjunctive form touches only this one team; no
two-of-three team is affected.

**`CONJUNCTIVE_SYNERGY_BONUS` is 35 per declaration** (105 raw for the full team). **Sized against a
ladder, not derived from a mechanic** — say so whenever it moves. The owner's intent: Full AoD sits
level with Miyabi's best, clearly under Remielle's best, clearly over Alice's, and does not lead
the teams its own bosses were built for (Promeia/Remielle/Vivian on Scorched Horizon,
Kafka/Vivian/Yuzuha on Sanguine Sweeper, Aria/Remielle/Velina on Discordant Solo). On Solo the
favored schedule [SHILL-05] does the rest.

**35 is the floor.** At 32, AoD falls more than 1.5 bands under Miyabi on Butcher and Marionettes,
both equal-footing bosses (rankings TEST 94 b).

Rankings TEST 94 guards the sizing from both sides, per boss, against three references defined by
who is on the team (owner ruling):

* **Alice** (best team with Alice, no Remielle, no Miyabi): on every boss where both are viable,
  AoD is at least 3 bands better.
* **Miyabi** (best team with Miyabi, no Remielle): on equal footing (both viable, and the boss is
  weak to both ice and ether or to neither), within 1.5 bands. This is the bound that catches an
  undersized declaration.
* **Remielle** (best team with Remielle): its lead over AoD averages at least 3 bands, and it leads
  on more than 75% of bosses.

Per-boss, not a median: matchup swings single bosses by 15 bands either way, and no single value
could satisfy median bounds once the Remielle and Miyabi lines sat under a band apart. The
synthetic neutral boss is excluded because it is not a fight. Mechanics TEST 32 pins the *gating*
and deliberately knows nothing about the amount.

### The other two

* `synergy.tags` is unused (`[BUFF-13]` modelled what Ju Fufu's `["rupture"]` stood in for).
* `synergy.avoid` is a near-disqualification for anti-synergy too awkward to model
  mechanically — a hard disqualification in strict mode, a large penalty in
  [lenient mode](../engine/element-resistance.md). Currently unused by any unit.

### Additional unit metadata fields

* `displayText` is rendered on the Character Summary page.
* `gender` is the unit's gender (male, female, nonbinary, etc.). Not read by the code.
* `species` is the unit's species, subspecies or other species classifiers. Not read by the code.
