# Index

**This is a routing table, not a table of contents.** Find the row that matches what you are
about to do, read those files, and stop. The docs are split small on purpose — you should not
need more than two or three for any one task.

If you are just orienting: [engine/design-premise.md](engine/design-premise.md) is the shortest
thing that will make the rest make sense, and [GLOSSARY.md](GLOSSARY.md) defines the vocabulary.

## By task

| If you are... | Read |
|----|----|
| Adding or editing a unit's `mechanics` | [mechanics-overview](data-model/mechanics-overview.md), then the specific field's page |
| Choosing the **weight** for a buff or debuff from its in-game value | [buff weights](data-model/buff-weights.md) |
| Choosing the **weight** for a chain, ultimate or enhanced attack from its in-game multiplier | [burst weights](data-model/burst-weights.md) (draft) |
| Editing a unit's **stat line** (`ap`, `am`, ATK…) | [stats](data-model/stats.md) — and note it is *not* `damage.basic` |
| Writing a conditional (`when`, `cases`) | [predicates](data-model/predicates.md) |
| Adding or editing a boss | [boss-object](data-model/boss-object.md); for its `shill` ratings, [boss design levers](concepts/boss-design-levers.md) |
| Giving a unit a second role | [pseudoRole](data-model/pseudorole.md) + [role activation ripple](engine/role-activation-ripple.md) |
| Changing **cohesion** | [cohesion](engine/cohesion.md), then [known pitfalls](notes/known-pitfalls.md) — this has been rebuilt once and the wrong designs are recorded |
| Changing **disorders** | [disorder supply](concepts/disorder-supply.md) + [known pitfalls](notes/known-pitfalls.md) |
| Changing the **teamwork multiplier** | [teamwork multiplier](engine/teamwork-multiplier.md) + [known pitfalls](notes/known-pitfalls.md) |
| Changing anything in `team-scorer.js` | [layers](engine/layers.md) first — to know which layer owns the change |
| Resolving a new per-team value onto a unit | [unit context](engine/unit-context.md) — it goes on the context, never on `units.json` data |
| Working out why a team scores as it does | [reading scores](engine/reading-scores.md), then the relevant [archetype](archetypes/README.md) |
| Comparing scores across archetypes | [reading scores](engine/reading-scores.md) and [calibration](engine/calibration.md) — check which scale you are holding |
| Working on pull recommendations | [pull engine](recommendations/pull-engine.md) |
| Working on gap detection or coverage | [coverage and gaps](recommendations/coverage-and-gaps.md) |
| Working on Deadly Assault allocation | [deadly assault](bucketing/deadly-assault.md) |
| Working on the Deadly Assault **plan** (pins, fixed teams, share link) | [custom plans](bucketing/deadly-assault.md#custom-plans-pins), then [ux/pages](ux/pages.md#deadly-assault-matchups) |
| Working on **favorite teams** (star, Favorites page, share link) | [ux/favorites](ux/favorites.md), then [ux/pages](ux/pages.md#favorites) |
| Adding an agent to the tier list, or editing a **ladder** | [ux/ladders](ux/ladders.md) — every agent on the grid needs a ladder or a `refs` entry |
| Changing an agent's **tier**, or its tier-list justification | [tier notes](ux/tier-notes.md), then the [verification loop](tooling/verification-loop.md) (a tier is an engine input) |
| Changing the **agent picker** (focus tiles and popup) | [ux/pages](ux/pages.md#agent-picker-shared) |
| Changing **lenient mode** or what a lenient result may be labelled | [lenient mode](engine/element-resistance.md#lenient-mode) ([LEN-01..04](reference/TAGS.md)) |
| Changing how results **look** (cards, tiles, spacing, mobile) | [ux/README](ux/README.md), then the page in [ux/pages](ux/pages.md) |
| Adding a page, or changing colours, fonts, `<head>` meta or base styles | [ux/style-guide](ux/style-guide.md) |
| About to restyle a layout that seems obviously better | [ux/decisions](ux/decisions.md) — several have been tried and rejected |
| Running or debugging a CLI script | [CLI reference](tooling/cli-reference.md) |
| Doing a **boss walk** (top-teams review with the owner) | [boss walk](tooling/boss-walk.md) |
| **Verifying a change** | [verification loop](tooling/verification-loop.md) and [measuring a change](tooling/measuring-a-change.md) |
| Chasing a `[TAG]` you found in the source | [reference/TAGS.md](reference/TAGS.md) |
| Deciding whether something is already settled | [adjudications](notes/adjudications.md) — do not re-litigate these |
| About to try something clever | [known pitfalls](notes/known-pitfalls.md) — it may already have been measured and rejected |
| Wondering what is broken right now | [STATUS.md](STATUS.md) and `issues/open/` (created when something is open) |
| Wondering when and why something changed | [CHANGELOG.md](CHANGELOG.md) (last 30 days), then `git log` |
| Proposing or picking up a future feature | [Rejected features](features/rejected.md) first, then the specs in [features/](features/) |

## The map

**[STATUS.md](STATUS.md)** — current state only: test state, what is open, what is deferred.
**[CHANGELOG.md](CHANGELOG.md)** — what shipped in the last 30 days, newest first. History, not status.
**[GLOSSARY.md](GLOSSARY.md)** — one-line definitions.

### `concepts/` — game domain

What the game does, independent of how this engine models it.
[Elements and roles](concepts/elements-and-roles.md) ·
[Anomaly reactions](concepts/anomaly-reactions.md) ·
[Disorder supply](concepts/disorder-supply.md) ·
[Lumen](concepts/lumen.md) ·
[Armorer, laceration, gash and maim](concepts/armorer-laceration-gash-maim.md) ·
[Additional abilities (`join`)](concepts/additional-abilities-join.md) ·
[Defensive assists](concepts/defensive-assists.md) ·
[Investment assumptions](concepts/investment-assumptions.md) ·
[Boss design levers](concepts/boss-design-levers.md)

### `archetypes/` — the seven classes and the team shapes

Start at the [roster](archetypes/README.md). One page per class, plus the shapes that are
defined by slot count rather than by carry:
[totalize](archetypes/totalize.md) (double stunner),
[stunless](archetypes/stunless.md) (no stunner),
[triple anomaly](archetypes/triple-anomaly.md),
[monoshock](archetypes/monoshock.md),
[wheelchairs](archetypes/wheelchairs.md).

### `data-model/` — how units and bosses are written

[Unit object](data-model/unit-object.md) ·
[mechanics overview](data-model/mechanics-overview.md) ·
[stats](data-model/stats.md) ·
[predicates](data-model/predicates.md) ·
[pseudoRole](data-model/pseudorole.md) ·
[damage and burst](data-model/damage-and-burst.md) ·
[buffs and debuffs](data-model/buffs-and-debuffs.md) ·
[buff weights](data-model/buff-weights.md) ·
[burst weights](data-model/burst-weights.md) ·
[utility](data-model/utility.md) ·
[scaling](data-model/scaling.md) ·
[declared archetypes](data-model/declared-archetypes.md) ·
[boss object](data-model/boss-object.md)

### `engine/` — how the score is produced

[Design premise](engine/design-premise.md) ·
[layers](engine/layers.md) ·
[unit context](engine/unit-context.md) ·
[L4 components](engine/l4-components.md) ·
[ultimates two-channel](engine/ultimates-two-channel.md) ·
[cohesion](engine/cohesion.md) ·
[teamwork multiplier](engine/teamwork-multiplier.md) ·
[diametric synergy](engine/diametric-synergy.md) ·
[role activation ripple](engine/role-activation-ripple.md) ·
[element resistance](engine/element-resistance.md) ·
[calibration](engine/calibration.md) ·
[reading scores](engine/reading-scores.md) ·
[deliberately unmodeled](engine/deliberately-unmodeled.md)

### `recommendations/` — the pull engine

[Pull engine](recommendations/pull-engine.md) ·
[coverage and gaps](recommendations/coverage-and-gaps.md) ·
[mechanicsFitScore](recommendations/mechanics-fit-score.md) ·
[codependency gating](recommendations/codependency-gating.md) ·
[partner ladder](recommendations/partner-ladder.md) ·
[cards and priority](recommendations/cards-and-priority.md) · [gap cards](recommendations/gap-cards.md) ·
[who is a pull](recommendations/who-is-a-pull.md) ·
[scenario tables](recommendations/scenario-tables.md)

### `bucketing/` — Deadly Assault

[Deadly assault](bucketing/deadly-assault.md) — marginal value, rank bands, allocation, custom plans (pins).

### `ux/` — how results look

[Overview](ux/README.md) ·
[style guide](ux/style-guide.md) ·
[result cards](ux/result-cards.md) ·
[tiles](ux/tiles.md) ·
[responsive](ux/responsive.md) ·
[pages](ux/pages.md) ·
[roster FLEX](ux/roster-flex.md) ·
[tier notes](ux/tier-notes.md) ·
[settled UX calls](ux/decisions.md)

### `tooling/`

[CLI reference](tooling/cli-reference.md) ·
[verification loop](tooling/verification-loop.md) ·
[measuring a change](tooling/measuring-a-change.md) ·
[boss walk](tooling/boss-walk.md)

### `notes/` — what the code cannot tell you

[Guiding principles](notes/guiding-principles.md) — the rules the engine is built on.
[Known pitfalls](notes/known-pitfalls.md) — what has been tried and failed, with the numbers.
[Adjudications](notes/adjudications.md) — settled calls; do not re-open these.
[Agent notes](notes/agent-notes.md) — how to work in this repo without breaking it.

### `issues/`

[How the issue system works](issues/README.md) ·
`open/` · [deferred](issues/deferred/) · `resolved/` (gitignored)

### `features/` — accepted future features

One spec per feature. Turned-down ideas and why: [rejected](features/rejected.md).
[every curve in the scorer earns its place](features/scorer-math-every-curve-earns-its-place.md) ·
[pull or save](features/pull-or-save.md).
Proposed, undecided: [precomputed ratings](features/proposed/precomputed-ratings.md).
Low priority: [accessibility pass](features/low-priority/accessibility.md) ·
[first-visit roster setup](features/low-priority/first-visit-roster-setup.md) ·
[nav by player goal](features/low-priority/nav-by-player-goal.md).
Deferred: [W-Engine priorities](features/deferred/w-engines.md).
Questionable: [classification baseline](features/questionable/classification-baseline.md) ·
[who to build](features/questionable/who-to-build.md).

### `reference/`

[TAGS.md](reference/TAGS.md) — resolve a `[COH-04]` style reference from the source.
