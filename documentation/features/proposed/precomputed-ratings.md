# PROPOSAL: Precomputed team ratings

**Status:** proposed; the owner is thinking it over. Nothing is decided or built, and no accepted
feature depends on it.

## The idea

Today, whenever a page needs to know how good a team is, the browser runs the scoring engine. This
proposal adds a second way: **work out every team's rating once, before release, and ship the answers
as a data file** that a page can look things up in.

It works because a team's rating depends only on the three agents and the boss. Who owns them makes
no difference.

## Why consider it

Some questions need a player's whole roster rated against every boss:

* "For how many bosses do I have a strong team?"
* "What would change if I pulled Kafka?"

Answering those in the browser took about 9 seconds for a 48-agent roster, and rosters grow every
patch. That is ruled out. With a lookup the same answers take milliseconds.

## What it is not

**It does not replace the scoring engine on the site.** Two pages can never use a lookup:

* Team Recommendations, where the player invents the boss.
* Deadly Assault plans, where the player can pin a team that isn't legal.

The engine stays, and pages that use it today don't change. Only a new feature that needs every
boss at once would read the file.

## How it would work

**Before release,** a script takes every legal team, rates it against every boss, and writes one row
per team:

| Team | Needs FLEX | Butcher | Typhon | Priest | … |
|----|----|----|----|----|----|
| A / B / C | – | Great | OK | Good | … |
| A / B / D | D | Good | OK | OK | … |

It is a generated file, like `calibration.json`: never edited by hand, and stamped so a check can
tell when it is out of date.

**On the page,** the code reads down the rows and keeps those whose three agents the player owns. For
"what if I pulled Kafka?", it reads them again counting Kafka as owned.

### FLEX, potential visions and new team shapes

* **FLEX** doesn't multiply the rows. A team is always three agents, and the count below already
  includes every team FLEX can unlock. The "Needs FLEX" column says which member the player must
  have marked.
* **Potential visions and new kits** need nothing special. The file holds results, not rules: edit
  `units.json` as usual, run the script, and new teams appear.

## What a prototype measured

*Next year* adds 26 agents, cloned from recent ones.

| | Today (65 agents) | Next year (91 agents) |
|----|----|----|
| Rows | 11,547 | 30,396 |
| File size, raw / compressed | 124 KB / 60 KB | 327 KB / 130 KB |
| Script, once per release | 17 s | 38 s |
| Lookup for one roster, any size | under 5 ms | under 5 ms |

Lookups matched live scoring on every boss checked. Not tested: phones, players who change which
agents are FLEX, and boss variations such as Dead End Butcher, which the prototype left out.

## Why hesitate

1. **Two sources of truth.** If the file is out of date, one page can say "no strong team" while
   Agent Teams shows one. `release-check.mjs` could catch it, but only when it is run.
2. **Rigidity.** Every scoring or data fix needs the file regenerated before it ships, including a
   quick fix mid-patch.
3. **It invites more.** Once the file exists, moving other pages onto it will look tempting, and
   each move makes the first two problems bigger.

## The alternative already chosen

[Pull or save](../pull-or-save.md) needs no file and no scoring. It counts complete teams by tier,
which describes a whole roster well. What it can't do is say what one particular pull would change:
in testing, pulls that added no complete team by its count still sometimes added almost a whole
strong team in fights. **That is the one thing this proposal would buy.**

So the question for the owner is narrow: is "Kafka gives you strong teams for 9 more bosses" worth
one more generated file?
