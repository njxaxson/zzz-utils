# FEATURE: Pull or save

**Status:** accepted in principle (owner); requirements in draft, to be refined over several rounds.
Changes what Pull Recommendations says about a roster and its banners. Nothing is built.

## The goal

A player opening Pull Recommendations should leave knowing three things:

1. **Where they stand:** what their roster can do today.
2. **What a pull would change:** in fights, not in categories.
3. **Whether to pull at all.** "Save" should be as clear and respectable an answer as "pull".

## The problem

### Roster Health grades the parts, not the teams

The rating averages the best tier in each category, then caps it when gaps remain. It never looks at
a team. Measured on the sample rosters, where a *strong* team is one rated Good or better:

| Roster | Agents | Roster Health says | Bosses with a strong team | Strong teams at once, of 3 |
|----|----|----|----|----|
| Thin 2 | 8 | Partial Coverage | 0 of 21 | 0.0 |
| Mid 1 | 22 | Partial Coverage · Narrow: Attack | 2 of 21 | 0.2 |
| Deep 1 | 33 | Solid Foundation | 15 of 21 | 1.5 |
| Loaded 1 | 45 | Solid Foundation | 21 of 21 | 3.0 |

*Strong teams at once* is the average over every possible boss trio, with no agent shared.

Loaded 1 can bring three strong teams to any trio in the game, and gets the same label as a roster
half as capable. Thin 2 has no strong team for any boss, and gets the same label as Mid 1.

### A verdict doesn't say what it would change

"High" can mean very different things:

| Roster | Banner agent | Verdict | Strong teams at once | Bosses that gain a strong team |
|----|----|----|----|----|
| Mid 1 | Sunbringer | High | 0.2 → 1.0 | 15 |
| Light 1 | Kafka | High | 0.0 → 0.7 | 9 |
| Light 1 | Sunbringer | High | 0.0 → 0.1 | 1 |
| Loaded 1 | Robin | High | 3.0 → 3.0 | 0 |

The first is transformative. The last changes nothing the player would notice.

### The page has no way to say "save"

Its only no-pull message appears when there are no cards at all, which a large roster still
doesn't reach. Priority also turns *relative* on developed rosters, so something always looks
urgent. That was deliberate: a page of uniform Lows gives no guidance. But the missing guidance is
often "you're fine; save."

## Proposal

The cards, their order and their priorities stay as they are. Three things change above them.

### 1. Roster Health leads with fights

> **ROSTER HEALTH: Two strong teams**
> You have a strong team for 15 of 21 bosses, and can usually field one or two at once in Deadly
> Assault.
> *Thinnest: rupture. No strong answer to Miasma Priest, …*

The label comes from strong teams at once, so it can't contradict the sentence under it. Draft
labels:

| Strong teams at once | Label |
|----|----|
| under 0.5, no boss covered | Getting started |
| under 0.5 | First strong team |
| 0.5 to 1.5 | One strong team |
| 1.5 to 2.5 | Two strong teams |
| 2.5 and over | Ready for anything |

The archetype and element summary stays as the second line: it explains *why*. The "Narrow" label
stays too.

### 2. Each banner tile says what it changes

One short line under the verdict:

* "Strong teams for 9 more bosses"
* "Better teams on 7 bosses, none strong yet"
* "Little change for you"

The middle form matters. Early rosters often stay at zero strong teams after any single pull, so
a strong-team count alone would tell a new player that nothing is worth pulling.

### 3. One overall call: pull or save

A sentence above the banner strip:

| Call | When | Draft wording |
|----|----|----|
| **Pull** | A current-banner agent gives the roster new strong teams | "Kafka is worth pulling now: strong teams for 9 more bosses." |
| **Wait** | An upcoming agent clearly beats everyone current | "Consider waiting for Cecilia: she does more for you than anyone available now." |
| **Save** | Nobody current or upcoming changes much | "Save your pulls. Nobody on these banners changes much for you." |
| **You're set** | As Save, and the roster is Ready for anything | "You're set. Pull for fun, or save for the next agent you love." |

It uses only `banners.json`, which is already kept up to date. It never predicts a rerun or gives
a date.

### 4. "You already own an upgrade"

When an owned agent rose a tier in the current version, say so beside the call:

> Ju Fufu rose to T0.5 this patch, and you already have her.

This folds in the "what did this patch change for me?" idea. On its own it is too narrow for a
page: in recent patches only one to five agents rose, and many players own none of them. As one
line it costs nothing when it doesn't apply, and it supports the message here: improvement
doesn't always need a pull. It reads the `history` in `tier-notes.json`, already kept each release.

## How it fits the engine

* **The pull engine still never scores a team.** This is a separate module that uses the shared
  team scoring (`team-pool.js`) to *describe* results. It never changes a priority, an order or a
  ladder.
* **When the two disagree, show both.** A High verdict over "Little change for you" is honest only
  if the player can see why (a T0 with a long future). If a disagreement looks silly, that's a
  finding about the verdict, to be fixed in the pull engine on its merits.
* **It is bounded.** One roster and a handful of banner agents, not open-ended what-if scoring. In
  Node, scoring took about 1 second for a 33-agent roster and 9 for a 48-agent one, plus up to
  1 second per banner agent. Combining the scores into three-team results is negligible.
* **So it loads after the cards.** Cards appear at once, as today. The outcome lines fill in
  behind them without freezing the page.

## Not included

* Off-banner suggestions ("save for Velina"). The site has no rerun data, and won't.
* Pull budgets, pity or odds. That is the Gacha Simulator's job.
* Mindscapes, W-Engines, or any investment beyond the engine's fixed assumptions.
* Which owned agents to raise: see [who to build](proposed/who-to-build.md).

## Decisions to make, in order

Each has a suggested default, so any of them can wait.

1. **Can the page say "Save" while showing a High card?** Loaded 1 with Robin is the test case.
   *Suggested:* yes. The call speaks for the account; the card explains the agent's long-term case.
2. **Is "Good or better" the right line for a strong team?** *Suggested:* yes. OK is a very wide
   band that covers nearly everything a new roster can field.
3. **Does Roster Health's label get replaced, or only its sentence?** *Suggested:* replace it. Two
   recommendations tests read the current labels and would change.
4. **How much change counts as "changes much"?** *Suggested:* choose it by walking the sample
   rosters together, as with the rating bands.
5. **Do upcoming agents get an outcome line?** Their kits can still change. *Suggested:* yes, since
   they already get a verdict.

## Suggested first step

No UI. A script prints the new Roster Health text, banner lines and overall call for the ten
sample rosters. The owner reads them as a player would, and the wording and thresholds get settled
there before the page changes.
