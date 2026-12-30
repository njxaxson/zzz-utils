# FEATURE: Pull or save

**Status:** accepted in principle (owner); the details below are a draft to refine. Nothing is built.

## In short

The Pull Recommendations page is good at saying *who* to pull. It is poor at saying *how strong your
roster already is*, and it never says *"you don't need to pull anyone."*

This feature changes the **top of that page** so it answers those two questions first. The
recommendation cards underneath don't change. Nothing here runs the scoring engine, so the page
stays as fast as it is now.

## What the player sees

The example is *Loaded 1*, a sample roster of 45 agents that includes most of the best in the game.

**Today:**

> **ROSTER HEALTH: Solid Foundation**
> Your roster has strong attack DPS, strong anomaly DPS, strong rupture DPS, strong armorer DPS, a
> premium support, though coverage is narrow, and a premium stunner, though coverage is narrow, with
> well-rounded coverage across the board.
>
> **Current banners:** Robin **High** · Alice **No**
> **Upcoming banners:** Cecilia **High** · Hugie **No**
>
> *(then the recommendation cards)*

This player has nearly everything. The page gives them a lukewarm label and two urgent pulls.

**Proposed:**

> **ROSTER HEALTH: Three complete teams**
> You have enough top agents for all three Deadly Assault teams at once.
>
> **You're set.** Pull for fun, or save for the next agent you love.
> *Ju Fufu and Sigrid both rose a tier this patch, and you already own them.*
>
> **Current banners:** Robin **High** · Alice **No**
> **Upcoming banners:** Cecilia **High** · Hugie **No**
>
> *(then the same recommendation cards)*

There are three changes: a new Roster Health label and sentence, one line of overall advice, and an
occasional line about agents who improved. Each is described below.

## Change 1: Roster Health counts complete teams

### What's wrong today

The label is an average of how good the player's best agent is in each category (attack DPS, support,
stunner and so on). An average hides what matters: whether those agents add up to teams. The
45-agent roster above and a 33-agent roster with no rupture or armorer DPS are both "Solid Foundation".

### The new rule

Count how many **complete teams** the player could field at the same time, up to three. Three is the
number Deadly Assault asks for.

A complete team is three agents who:

1. are all **T0.5 or better** on the tier list;
2. **can legally play together** (the same rule every team page uses, including FLEX);
3. fill the jobs a team needs: **a main DPS, a stunner and a support**, or for anomaly teams, **a main
   DPS with one or two other anomaly agents**, and a support if there is only one;
4. **aren't already used** in another team being counted.

The label is the count:

| Complete teams | Label | Sentence |
|----|----|----|
| 0 | No complete team yet | "Your closest is anomaly: it needs a top stunner." |
| 1 | One complete team | "Your next closest is rupture: it needs a top support." |
| 2 | Two complete teams | As above |
| 3 | Three complete teams | "You have enough top agents for all three Deadly Assault teams at once." |

"Closest" is the DPS type with the fewest missing pieces. The page already works out the best DPS,
stunner and support for each type, so this only puts it into words.

"Complete" means the pieces are there. It doesn't promise a win against a particular boss.

### Does counting by tier work?

It was compared with real scores on 184 generated rosters of every size. "Strong teams" means teams
the engine rates Good or better, averaged over every set of three bosses:

| Complete teams counted | Strong teams the engine finds, typical | Range |
|----|----|----|
| 0 | 0.0 | 0.0 to 0.8 |
| 1 | 0.8 | 0.0 to 2.7 |
| 2 | 1.8 | 0.1 to 3.0 |
| 3 | 3.0 | 2.2 to 3.0 |

It is reliable at both ends and rough in the middle. The ends matter most: "you have nothing yet" and
"you're set" are the two messages that must not be wrong.

**Known weakness:** "can legally play together" isn't "play well together". On *Deep 1* it counts
Sigrid with Lucia, a rupture support, and reaches three teams when the engine finds about two.
Requiring the support and stunner to *suit* the DPS should fix this; the pull engine already has that
check (`mechanicsFitScore`). It hasn't been tested here.

## Change 2: One line of overall advice

Today the player must work out the overall message from several verdicts and up to ten cards. A
single line should say it. Go down this list and use the first row that fits:

| Advice | When | What it says |
|----|----|----|
| **You're set** | Three complete teams | "You're set. Pull for fun, or save for the next agent you love." |
| **Pull** | Someone on a **current** banner is High | "Worth pulling now: Sunbringer." |
| **Wait** | Someone on an **upcoming** banner is High | "Consider waiting for Cecilia." |
| **Save** | None of the above | "Save your pulls. Nobody on these banners is a priority for you." |

*High* is the verdict the page already shows on each banner agent.

**Why "You're set" comes first.** A T0 agent on a banner almost always gets a High verdict, by design.
All 184 test rosters had at least one High agent on the current or upcoming banners, so a rule of
"save when nobody is High" would never fire for the players who most need to hear it.

**What about the High verdict still showing below?** Both are true. The advice is about the
*account*: it has what it needs. The verdict is about the *agent*: Robin is excellent and would be
useful.

## Change 3: "You already own an upgrade"

If an agent the player owns **moved up a tier in the current version**, say so under the advice:

> *Ju Fufu rose to T0.5 this patch, and you already own her.*

Players often bench an agent and never hear that a potential vision made them good. It also supports
the message here: getting stronger doesn't always take a pull.

The information is already in `tier-notes.json`. Only one to five agents rise in most patches, so most
players see nothing, and then the line isn't shown.

## What the sample rosters would say

With the rules above and the current banners:

| Roster | Agents | Label today | Proposed label | Advice |
|----|----|----|----|----|
| Thin 1 | 10 | Significant Gaps | No complete team yet | Pull Sunbringer |
| Thin 2 | 8 | Partial Coverage | No complete team yet | Pull Sunbringer |
| Light 1 | 13 | Significant Gaps | No complete team yet | Pull Sunbringer, Kafka or Alice |
| Light 2 | 15 | Partial Coverage | No complete team yet | Pull Sunbringer, Kafka or Alice |
| Mid 1 | 22 | Partial Coverage | One complete team | Pull Sunbringer |
| Mid 2 | 21 | Partial Coverage | No complete team yet | Pull Sunbringer |
| Deep 1 | 33 | Solid Foundation | Three complete teams (too generous) | You're set (should be Wait for Cecilia) |
| Deep 2 | 31 | Solid Foundation | Two complete teams | Wait for Cecilia |
| Loaded 1 | 45 | Solid Foundation | Three complete teams | You're set |
| Loaded 2 | 48 | Solid Foundation | Three complete teams | You're set |

## What doesn't change

* The cards, their order, their priorities and the reasons on them.
* The verdict on each banner agent.
* The pull engine's rules. This only reads its results.
* `banners.json` stays the only banner data. No dates and no rerun predictions.

## Not included

* **What one pull would change in fights** ("strong teams for 9 more bosses"). That needs scoring
  against every boss: see [precomputed ratings](proposed/precomputed-ratings.md).
* Which owned agents to raise: see [who to build](questionable/who-to-build.md).
* Pull budgets and odds, which belong to the Gacha Simulator.

## Decisions for the owner, in order

1. **May the page say "You're set" above a High verdict?** This decides whether the feature works at
   all. *Suggested:* yes, for the reason given under Change 2.
2. **Is T0.5 the right bar for a complete team?** *Suggested:* yes. T1 would include agents the tier
   list calls "good, but not optimal".
3. **Do the new labels replace the six current ones?** *Suggested:* yes. Two recommendations tests
   read the current labels and would need updating.
4. **Does the "Narrow: Attack" tag stay?** *Suggested:* drop it. "Your next closest is…" says the same
   thing more helpfully.

## First step

No page changes. Add the "suits the DPS" check, then print this feature's text for the ten sample
rosters. The owner reads it as a player would, and the rules and wording are settled there.
